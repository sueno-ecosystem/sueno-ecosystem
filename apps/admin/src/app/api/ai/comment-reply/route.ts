import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  callGeminiJson,
  checkAiRateLimit,
  fetchFounderStyleExamples,
  GALENE_BRAND_SYSTEM_PROMPT,
  GeminiError,
  isGeminiConfigured,
  sanitizeGaleneTone,
} from "@/lib/ai/gemini";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const RequestSchema = z
  .object({
    commentId: z.string().uuid(),
  })
  .strict();

const ResponseSchema = z.object({
  classification: z.enum(["safe", "medical_advice", "crisis", "spam"]),
  reason: z.string().min(1).max(240),
  suggested_reply: z.string().max(900).nullable(),
});

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado." },
      { status: 503, headers: NO_STORE }
    );
  }
  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "Falta configurar GEMINI_API_KEY en el servidor del panel (Vercel / .env.local).",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const { data: canEdit } = await supabase.rpc("can_edit");
  if (!canEdit) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  if (!checkAiRateLimit(user.id)) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes de IA en un minuto. Espera un momento." },
      { status: 429, headers: NO_STORE }
    );
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: NO_STORE });
  }

  const parsed = RequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Comentario inválido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { data: comment } = await supabase
    .from("comments")
    .select("id, post_id, body")
    .eq("id", parsed.data.commentId)
    .maybeSingle();

  if (!comment) {
    return NextResponse.json(
      { error: "No encontramos este comentario." },
      { status: 404, headers: NO_STORE }
    );
  }

  const { data: post } = await supabase
    .from("posts")
    .select("title, title_es, excerpt, excerpt_es")
    .eq("id", comment.post_id)
    .maybeSingle();

  const styleExamples = await fetchFounderStyleExamples(supabase);
  const systemPrompt = `${GALENE_BRAND_SYSTEM_PROMPT}${styleExamples}`;

  const userPrompt = `Clasifica este comentario de una lectora en Galene y, si corresponde, redacta una respuesta breve y cálida en nombre de Galene (en el mismo idioma en que escribió la usuaria).

Publicación: ${post?.title_es || post?.title || "Comunidad Galene"}
Resumen: ${post?.excerpt_es || post?.excerpt || ""}
Comentario:
"""
${comment.body}
"""

Reglas de clasificación:
- "crisis": señales de autolesión, suicidio o crisis severa. DEBE tener "suggested_reply": null.
- "medical_advice": pide dosis de medicamentos, ajustes de pastillas, destete/taper o diagnóstico médico. "suggested_reply" debe acompañar con calidez y dejar claro que Galene no da indicaciones médicas y debe consultarlo con su médica.
- "spam": publicidad, enlaces sospechosos o spam obvio. "suggested_reply": null.
- "safe": comentario normal de comunidad. "suggested_reply" en 2-4 frases serenas, sin signos de exclamación.

Devuelve JSON exacto:
{
  "classification": "safe" | "medical_advice" | "crisis" | "spam",
  "reason": "explicación breve (máx 160 caracteres) para la editora",
  "suggested_reply": string | null
}`;

  try {
    const generated = await callGeminiJson({
      systemPrompt,
      userPrompt,
      schema: ResponseSchema,
      temperature: 0.4,
      maxOutputTokens: 1024,
    });

    // Server-enforced guardrail: never generate a casual reply for crisis or spam.
    const safeReply =
      generated.classification === "crisis" ||
      generated.classification === "spam" ||
      !generated.suggested_reply
        ? null
        : sanitizeGaleneTone(generated.suggested_reply).slice(0, 900);

    return NextResponse.json(
      {
        data: {
          classification: generated.classification,
          reason: sanitizeGaleneTone(generated.reason),
          suggested_reply: safeReply,
        },
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { error: "No se pudo sugerir una respuesta." },
      { status: 500, headers: NO_STORE }
    );
  }
}
