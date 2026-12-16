import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  callGeminiChatJson,
  checkAiRateLimit,
  fetchFounderStyleExamples,
  GALENE_BRAND_SYSTEM_PROMPT,
  GeminiError,
  isGeminiConfigured,
  sanitizeGaleneTone,
} from "@/lib/ai/gemini";
import {
  AiWorkflowIdSchema,
  NewsletterDraftSchema,
  PostDraftSchema,
  ProductDraftSchema,
  SeoDraftSchema,
  TestimonialDraftSchema,
  type AiWorkflowId,
} from "@/lib/ai/workflows";

const MAX_BODY_BYTES = 30_720;
const NO_STORE = { "Cache-Control": "private, no-store" };

const ChatRequestSchema = z
  .object({
    workflow: AiWorkflowIdSchema,
    messages: z
      .array(
        z
          .object({
            role: z.enum(["user", "model"]),
            text: z.string().trim().min(1).max(2500),
          })
          .strict()
      )
      .min(1)
      .max(20),
    currentPath: z.string().trim().max(200).optional(),
  })
  .strict();

function getChatResponseSchema(workflow: AiWorkflowId) {
  const draftSchema =
    workflow === "product"
      ? ProductDraftSchema.nullable()
      : workflow === "post"
        ? PostDraftSchema.nullable()
        : workflow === "newsletter"
          ? NewsletterDraftSchema.nullable()
          : workflow === "testimonial"
            ? TestimonialDraftSchema.nullable()
            : workflow === "seo"
              ? SeoDraftSchema.nullable()
              : z.null();

  return z.object({
    reply_markdown: z.string().trim().min(1).max(3500),
    step_label: z.string().trim().min(1).max(120),
    progress_percent: z.number().min(0).max(100),
    quick_replies: z.array(z.string().trim().min(1).max(80)).max(3).default([]),
    ready_to_create: z.boolean(),
    draft: draftSchema,
  });
}

function sanitizeDraft(workflow: AiWorkflowId, draft: unknown): unknown {
  if (!draft || typeof draft !== "object") return null;

  if (workflow === "product") {
    const d = draft as z.infer<typeof ProductDraftSchema>;
    return {
      ...d,
      name: sanitizeGaleneTone(d.name),
      description: sanitizeGaleneTone(d.description),
      why_we_made_it: sanitizeGaleneTone(d.why_we_made_it),
      characteristics: d.characteristics.map((c) => ({
        label: sanitizeGaleneTone(c.label),
        value: sanitizeGaleneTone(c.value),
      })),
      measurements: sanitizeGaleneTone(d.measurements),
      care_instructions: sanitizeGaleneTone(d.care_instructions),
      shipping_returns_policy: sanitizeGaleneTone(d.shipping_returns_policy),
      seo_title: sanitizeGaleneTone(d.seo_title).slice(0, 70),
      seo_description: sanitizeGaleneTone(d.seo_description).slice(0, 160),
    };
  }

  if (workflow === "post") {
    const d = draft as z.infer<typeof PostDraftSchema>;
    const cleanBlocks = (blocks: z.infer<typeof PostDraftSchema>["body_es"]) =>
      blocks.map((b) =>
        b.type === "list"
          ? { type: "list" as const, items: b.items.map(sanitizeGaleneTone).filter(Boolean) }
          : b.type === "heading"
            ? { type: "heading" as const, level: b.level, text: sanitizeGaleneTone(b.text) }
            : { type: b.type, text: sanitizeGaleneTone(b.text) }
      );
    return {
      ...d,
      title_es: sanitizeGaleneTone(d.title_es),
      excerpt_es: sanitizeGaleneTone(d.excerpt_es),
      body_es: cleanBlocks(d.body_es),
      title_en: sanitizeGaleneTone(d.title_en),
      excerpt_en: sanitizeGaleneTone(d.excerpt_en),
      body_en: cleanBlocks(d.body_en),
      seo_title: sanitizeGaleneTone(d.seo_title).slice(0, 70),
      seo_description: sanitizeGaleneTone(d.seo_description).slice(0, 160),
    };
  }

  if (workflow === "newsletter") {
    const d = draft as z.infer<typeof NewsletterDraftSchema>;
    return {
      subject: sanitizeGaleneTone(d.subject),
      blocks: d.blocks.map((b) =>
        b.type === "list"
          ? { type: "list" as const, items: b.items.map(sanitizeGaleneTone).filter(Boolean) }
          : b.type === "button"
            ? { ...b, label: sanitizeGaleneTone(b.label) }
            : b.type === "divider"
              ? b
              : { type: b.type, text: sanitizeGaleneTone(b.text) }
      ),
    };
  }

  if (workflow === "testimonial") {
    const d = draft as z.infer<typeof TestimonialDraftSchema>;
    return {
      ...d,
      name: sanitizeGaleneTone(d.name),
      quote_es: sanitizeGaleneTone(d.quote_es),
      quote_en: sanitizeGaleneTone(d.quote_en),
      context_es: sanitizeGaleneTone(d.context_es),
      context_en: sanitizeGaleneTone(d.context_en),
    };
  }

  if (workflow === "seo") {
    const d = draft as z.infer<typeof SeoDraftSchema>;
    return {
      es: {
        home_title: sanitizeGaleneTone(d.es.home_title),
        home_description: sanitizeGaleneTone(d.es.home_description).slice(0, 160),
        title_template: sanitizeGaleneTone(d.es.title_template),
        site_name: sanitizeGaleneTone(d.es.site_name),
      },
      en: {
        home_title: sanitizeGaleneTone(d.en.home_title),
        home_description: sanitizeGaleneTone(d.en.home_description).slice(0, 160),
        title_template: sanitizeGaleneTone(d.en.title_template),
        site_name: sanitizeGaleneTone(d.en.site_name),
      },
    };
  }

  return null;
}

function buildWorkflowInstructions(workflow: AiWorkflowId, pillarList: string): string {
  switch (workflow) {
    case "product":
      return `FLUJO GUIADO: Creación de Producto en Galene Atelier.
Tu objetivo es entrevistar a la fundadora con 1 o 2 preguntas claras por turno hasta reunir la información real para llenar la plantilla oficial:
- Paso 1: Nombre y esencia de la pieza.
- Paso 2: Materiales, confección ("Hecho en Colombia"), medidas exactas y por qué lo creamos.
- Paso 3: Cuidados, lavado y política de envío/devolución (y stock/peso si los conoce).
- Paso 4: Cuando ya tengas suficiente información (generalmente tras 2–3 respuestas de ella, o inmediatamente si te pide que generes con lo que ya dijo), pon "ready_to_create": true y rellena TODOS los campos de "draft" según este esquema exacto:
{
  "name": "string",
  "description": "descripción editorial calma y clara",
  "why_we_made_it": "por qué existe esta pieza",
  "characteristics": [{ "label": "Material", "value": "..." }],
  "measurements": "medidas claras en cm/pulgadas",
  "care_instructions": "cómo cuidarla y lavarla",
  "shipping_returns_policy": "tiempos de envío y devoluciones",
  "seo_title": "máx 65 caracteres",
  "seo_description": "máx 155 caracteres",
  "stock": number | null,
  "weight_grams": number | null
}`;

    case "post":
      return `FLUJO GUIADO: Creación de Publicación bilingüe (ES + EN) para Diario de las 4am.
Pilares válidos existentes en Supabase (usa exactamente uno de estos slugs en "pillar"):
${pillarList || "- calma\n- sueno\n- textiles"}

Pasos de la entrevista (1–2 preguntas por turno):
- Paso 1: Tema principal y formato ("article", "episode" o "video").
- Paso 2: Ángulo personal, qué probó ella o qué evidencia quiere compartir, y el pilar más cercano.
- Paso 3: Tono o cierre deseado. Si ya te dio el enfoque suficiente o te pide redactarlo ya, entrega "ready_to_create": true con el JSON completo bilingüe:
{
  "post_type": "article" | "episode" | "video",
  "pillar": "slug exacto de la lista",
  "title_es": "...",
  "excerpt_es": "...",
  "body_es": [{ "type": "paragraph" | "heading" | "quote" | "list", ... }],
  "title_en": "...",
  "excerpt_en": "...",
  "body_en": [...],
  "seo_title": "máx 65 chars",
  "seo_description": "máx 155 chars"
}
Usa 4 a 7 bloques con buen ritmo en ambos idiomas. Recuerda: cero signos de exclamación y cero dosis médicas.`;

    case "newsletter":
      return `FLUJO GUIADO: Redacción de Newsletter semanal (Resend).
Pasos (1–2 preguntas por turno):
- Paso 1: Objetivo del correo (bienvenida, nuevo post, novedad) y audiencia.
- Paso 2: Mensaje central o enlace principal (si no menciona URL, usa "https://galenesleep.com/comunidad").
- Paso 3: Cuando tengas la idea clara (tras 1–2 turnos o si te pide generarlo), entrega "ready_to_create": true y rellena:
{
  "subject": "asunto íntimo y sin exclamaciones (máx 90 chars)",
  "blocks": [
    { "type": "heading", "text": "..." },
    { "type": "paragraph", "text": "..." },
    { "type": "quote", "text": "..." },
    { "type": "button", "label": "Leer en Galene", "url": "https://galenesleep.com/comunidad", "style": "midnight" }
  ]
}`;

    case "testimonial":
      return `FLUJO GUIADO: Nuevo Testimonio (ES + EN) para el carrusel de generaciones.
Pasos:
- Paso 1: Pregunta nombre de pila, edad/ciudad (contexto), y qué cambió para ella.
- Paso 2: Cuando te dé esos datos, redacta el testimonio bilingüe en frases breves y reales (máx 2 frases por cita) y elige el tono visual ("noche", "bruma", "alba", "piedra" o "pizarra"):
{
  "name": "...",
  "quote_es": "...",
  "quote_en": "...",
  "context_es": "Ciudad · Edad",
  "context_en": "City · Age",
  "tone": "noche" | "bruma" | "alba" | "piedra" | "pizarra"
}`;

    case "seo":
      return `FLUJO GUIADO: SEO del sitio (galenesleep.com, ES + EN).
Pasos:
- Paso 1: Pregunta qué énfasis quiere dar en Google (ej. Diario de las 4am, descanso femenino, Galene Atelier).
- Paso 2: Cuando te lo indique, devuelve "ready_to_create": true con títulos <= 60 chars, descripciones estrictamente <= 155 chars, plantilla "%s · Galene" y site_name "Galene":
{
  "es": { "home_title": "...", "home_description": "...", "title_template": "%s · Galene", "site_name": "Galene" },
  "en": { "home_title": "...", "home_description": "...", "title_template": "%s · Galene", "site_name": "Galene" }
}`;

    default:
      return `MODO LIBRE: Asistente editorial y estratégica de Galene.
Responde preguntas, haz lluvia de ideas, corrige textos al tono Galene o tradúcelos al inglés. En modo libre deja siempre "ready_to_create": false y "draft": null.`;
  }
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
      { error: "Falta configurar GEMINI_API_KEY en el servidor del panel." },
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

  const parsed = ChatRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Mensaje inválido para el asistente." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { workflow, messages, currentPath } = parsed.data;

  const [styleExamples, pillarsRes] = await Promise.all([
    fetchFounderStyleExamples(supabase),
    workflow === "post"
      ? supabase.from("pillars").select("slug, title_es, title").order("sort", { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const pillarList = (pillarsRes.data ?? [])
    .map((p) => `- ${p.slug} (${p.title_es || p.title})`)
    .join("\n");

  const systemPrompt = `${GALENE_BRAND_SYSTEM_PROMPT}${styleExamples}

${buildWorkflowInstructions(workflow, pillarList)}

Formato de respuesta OBLIGATORIO (JSON válido, sin texto fuera del JSON):
{
  "reply_markdown": "tu mensaje formateado con subtítulos cortos (**negrita**), párrafos breves y listas (- ) para guiar a la fundadora. Cero signos de exclamación.",
  "step_label": "ej. Paso 2 de 4 · Materiales y esencia",
  "progress_percent": 50,
  "quick_replies": ["opción rápida 1", "opción rápida 2"],
  "ready_to_create": false,
  "draft": null
}
${currentPath ? `\nLa editora está viendo ahora la ruta: ${currentPath}` : ""}
REGLA DE PUBLICACIÓN: Todo lo que se cree desde este chat se guarda SIEMPRE exclusivamente como **borrador (draft)** para que ella lo visualice en pantalla antes de publicar. Nunca digas que algo ya se publicó ni que salió en vivo.
Si la usuaria pide "generar ya" o ya dio los datos mínimos, marca ready_to_create = true y entrega el objeto draft completo listo para visualizar y guardar como borrador.`;

  try {
    const result = await callGeminiChatJson({
      systemPrompt,
      history: messages,
      schema: getChatResponseSchema(workflow),
    });

    const sanitizedDraft = result.ready_to_create
      ? sanitizeDraft(workflow, result.draft)
      : null;

    return NextResponse.json(
      {
        data: {
          reply_markdown: sanitizeGaleneTone(result.reply_markdown),
          step_label: sanitizeGaleneTone(result.step_label),
          progress_percent: Math.round(result.progress_percent),
          quick_replies: result.quick_replies.map(sanitizeGaleneTone).filter(Boolean),
          ready_to_create: Boolean(result.ready_to_create && sanitizedDraft),
          draft: sanitizedDraft,
        },
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { error: "No se pudo responder en el chat." },
      { status: 500, headers: NO_STORE }
    );
  }
}
