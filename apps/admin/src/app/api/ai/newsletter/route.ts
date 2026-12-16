import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site";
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
    prompt: z.string().trim().max(1500).optional(),
    postId: z.string().uuid().optional(),
  })
  .strict()
  .refine((v) => Boolean(v.prompt?.trim() || v.postId), {
    message: "Indica una idea o selecciona una publicación.",
  });

const SafeEmailBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: z.string().min(1).max(200) }),
  z.object({ type: z.literal("paragraph"), text: z.string().min(1).max(2500) }),
  z.object({ type: z.literal("quote"), text: z.string().min(1).max(800) }),
  z.object({
    type: z.literal("list"),
    items: z.array(z.string().min(1).max(300)).min(1).max(10),
  }),
  z.object({
    type: z.literal("button"),
    label: z.string().min(1).max(60),
    url: z.string().min(1).max(500),
    style: z.enum(["midnight", "gold"]).optional(),
  }),
  z.object({ type: z.literal("divider") }),
]);

const ResponseSchema = z.object({
  subject: z.string().min(1).max(120),
  blocks: z.array(SafeEmailBlockSchema).min(2).max(12),
});

function sanitizeHttpUrl(raw: string, fallback: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    // Fallback below
  }
  return fallback;
}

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
      { error: "Indica una idea o selecciona una publicación." },
      { status: 400, headers: NO_STORE }
    );
  }

  const siteUrl = getSiteUrl();
  let postContext = "";
  let defaultCtaUrl = `${siteUrl}/comunidad`;

  if (parsed.data.postId) {
    const { data: post } = await supabase
      .from("posts")
      .select("title, title_es, excerpt, excerpt_es, slug, body_es")
      .eq("id", parsed.data.postId)
      .maybeSingle();

    if (post) {
      defaultCtaUrl = `${siteUrl}/comunidad/${post.slug}`;
      const bodyPreview = Array.isArray(post.body_es)
        ? post.body_es
            .map((b) =>
              b && typeof b === "object" && "text" in b && typeof b.text === "string"
                ? b.text
                : ""
            )
            .filter(Boolean)
            .join(" ")
            .slice(0, 1200)
        : "";
      postContext = `Publicación seleccionada para anunciar:
Título: ${post.title_es || post.title}
Resumen: ${post.excerpt_es || post.excerpt || ""}
Enlace exacto: ${defaultCtaUrl}
Contenido: ${bodyPreview}`;
    }
  }

  const styleExamples = await fetchFounderStyleExamples(supabase);
  const systemPrompt = `${GALENE_BRAND_SYSTEM_PROMPT}${styleExamples}`;

  const userPrompt = `Escribe un correo / carta semanal para la comunidad de Galene (en español, voz serena y cercana de la fundadora).
${postContext ? `${postContext}\n` : ""}
${parsed.data.prompt ? `Indicaciones de la editora: ${parsed.data.prompt}` : ""}

Devuelve un JSON exacto con:
{
  "subject": "asunto íntimo y claro sin clickbait ni signos de exclamación (máx 80 caracteres)",
  "blocks": [
    { "type": "heading", "text": "..." },
    { "type": "paragraph", "text": "..." },
    { "type": "quote", "text": "..." },
    { "type": "paragraph", "text": "..." },
    { "type": "button", "label": "Leer en Galene", "url": "${defaultCtaUrl}", "style": "midnight" }
  ]
}`;

  try {
    const generated = await callGeminiJson({
      systemPrompt,
      userPrompt,
      schema: ResponseSchema,
    });

    const cleanBlocks = generated.blocks.map((b) => {
      if (b.type === "list") {
        return { type: "list" as const, items: b.items.map(sanitizeGaleneTone).filter(Boolean) };
      }
      if (b.type === "button") {
        return {
          type: "button" as const,
          label: sanitizeGaleneTone(b.label),
          url: sanitizeHttpUrl(b.url, defaultCtaUrl),
          style: b.style ?? ("midnight" as const),
        };
      }
      if (b.type === "divider") return b;
      return { type: b.type, text: sanitizeGaleneTone(b.text) };
    });

    return NextResponse.json(
      {
        data: {
          subject: sanitizeGaleneTone(generated.subject),
          blocks: cleanBlocks,
        },
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { error: "No se pudo redactar el borrador del correo." },
      { status: 500, headers: NO_STORE }
    );
  }
}
