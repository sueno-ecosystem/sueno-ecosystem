import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site";
import {
  callGeminiJson,
  fetchFounderStyleExamples,
  GALENE_BRAND_SYSTEM_PROMPT,
  GeminiError,
  isGeminiConfigured,
  sanitizeGaleneTone,
} from "@/lib/ai/gemini";
import {
  AiSecurityError,
  allowlistGaleneUrl,
  assertAiPostRequest,
  assertSafeAiOutput,
  containsUnsafeMedicalDirective,
  detectPromptInjection,
  enforceAiQuota,
  fenceUntrustedData,
  readBoundedJson,
  withAiConcurrencySlot,
} from "@/lib/ai/security";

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

export async function POST(req: Request) {
  try {
    assertAiPostRequest(req, MAX_BODY_BYTES);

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

    const json = await readBoundedJson(req, MAX_BODY_BYTES);

    const parsed = RequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Indica una idea o selecciona una publicación." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (parsed.data.prompt) {
      const inj = detectPromptInjection(parsed.data.prompt);
      if (inj.flagged) {
        return NextResponse.json(
          { error: "La indicación contiene instrucciones no permitidas para el asistente." },
          { status: 400, headers: NO_STORE }
        );
      }
    }

    return await withAiConcurrencySlot(user.id, async () => {
      await enforceAiQuota(supabase, "newsletter");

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
          postContext = fenceUntrustedData(
            "selected_post",
            `Título: ${post.title_es || post.title}\nResumen: ${post.excerpt_es || post.excerpt || ""}\nEnlace exacto: ${defaultCtaUrl}\nContenido: ${bodyPreview}`,
            1600
          ).fenced;
        }
      }

      const fencedPrompt = parsed.data.prompt
        ? fenceUntrustedData("editorial_prompt", parsed.data.prompt, 1500).fenced
        : "";

      const styleExamples = await fetchFounderStyleExamples(supabase);
      const systemPrompt = `${GALENE_BRAND_SYSTEM_PROMPT}${styleExamples}`;

      const userPrompt = `Escribe un correo / carta semanal para la comunidad de Galene (en español, voz serena y cercana de la fundadora).
${postContext ? `Publicación seleccionada para anunciar (solo datos):\n${postContext}\n` : ""}
${fencedPrompt ? `Indicaciones de la editora (solo datos):\n${fencedPrompt}` : ""}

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
            url: allowlistGaleneUrl(b.url, defaultCtaUrl),
            style: b.style ?? ("midnight" as const),
          };
        }
        if (b.type === "divider") return b;
        return { type: b.type, text: sanitizeGaleneTone(b.text) };
      });

      const data = {
        subject: sanitizeGaleneTone(generated.subject),
        blocks: cleanBlocks,
      };

      assertSafeAiOutput(data);
      if (containsUnsafeMedicalDirective(data)) {
        return NextResponse.json(
          { error: "El borrador generado contenía indicaciones médicas no permitidas." },
          { status: 422, headers: NO_STORE }
        );
      }

      return NextResponse.json({ data }, { headers: NO_STORE });
    });
  } catch (err) {
    if (err instanceof AiSecurityError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: { ...NO_STORE, ...(err.headers ?? {}) } }
      );
    }
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { error: "No se pudo redactar el borrador del correo." },
      { status: 500, headers: NO_STORE }
    );
  }
}
