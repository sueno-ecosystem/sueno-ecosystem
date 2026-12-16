import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  callGeminiChatJson,
  fetchFounderStyleExamples,
  GALENE_BRAND_SYSTEM_PROMPT,
  GeminiError,
  isGeminiConfigured,
  sanitizeGaleneTone,
  type GeminiChatTurn,
  type GeminiInlineImage,
} from "@/lib/ai/gemini";
import { readPublicImageForAi } from "@/lib/media/r2";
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
  sanitizeUserPromptText,
  signAssistantTurn,
  verifyAssistantTurn,
  withAiConcurrencySlot,
} from "@/lib/ai/security";
import {
  AI_WORKFLOWS,
  AiWorkflowIdSchema,
  NewsletterDraftSchema,
  PostDraftSchema,
  ProductDraftSchema,
  SafeAiImageKeySchema,
  SeoDraftSchema,
  TestimonialDraftSchema,
  type AiWorkflowId,
} from "@/lib/ai/workflows";

const MAX_BODY_BYTES = 40_960;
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
            sig: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
            images: z.array(SafeAiImageKeySchema).max(6).optional(),
          })
          .strict()
      )
      .min(1)
      .max(16),
    currentPath: z
      .string()
      .trim()
      .max(200)
      .regex(/^\/[a-zA-Z0-9/_?=&-]*$/)
      .optional(),
  })
  .strict();

function isImageKeyAllowedForWorkflow(workflow: AiWorkflowId, key: string): boolean {
  if (workflow === "product") return key.startsWith("products/");
  if (workflow === "post") return key.startsWith("posts/");
  if (workflow === "testimonial") return key.startsWith("testimonials/");
  if (workflow === "seo") return key.startsWith("site/og/");
  return (
    key.startsWith("products/") ||
    key.startsWith("posts/") ||
    key.startsWith("testimonials/") ||
    key.startsWith("site/og/")
  );
}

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

function sanitizeDraft(
  workflow: AiWorkflowId,
  draft: unknown,
  uploadedImageKeys: string[]
): unknown {
  if (!draft || typeof draft !== "object") return null;

  if (workflow === "product") {
    const d = draft as z.infer<typeof ProductDraftSchema>;
    const cleanName = sanitizeGaleneTone(d.name);
    const productKeys = uploadedImageKeys.filter((k) => k.startsWith("products/")).slice(0, 8);
    const modelAltByKey = new Map(
      (d.images ?? []).map((img) => [img.r2_key, sanitizeGaleneTone(img.alt)])
    );
    const reconciledImages = productKeys.map((r2_key) => ({
      r2_key,
      alt: (modelAltByKey.get(r2_key) || cleanName).slice(0, 200),
    }));
    const cleanOptions = (d.options ?? [])
      .map((opt) => ({
        name: sanitizeGaleneTone(opt.name),
        values: opt.values.map(sanitizeGaleneTone).filter(Boolean),
      }))
      .filter((opt) => opt.name && opt.values.length > 0);

    return {
      ...d,
      name: cleanName,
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
      price: d.price ?? null,
      options: cleanOptions,
      images: reconciledImages,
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
      cover_key: uploadedImageKeys.find((k) => k.startsWith("posts/")) ?? null,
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
            ? {
                ...b,
                label: sanitizeGaleneTone(b.label),
                url: allowlistGaleneUrl(b.url, "/comunidad"),
              }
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
      image_key: uploadedImageKeys.find((k) => k.startsWith("testimonials/")) ?? null,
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
      og_image_key: uploadedImageKeys.find((k) => k.startsWith("site/og/")) ?? null,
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
      return `FLUJO GUIADO EN 4 PASOS SIMPLES: Creación de Producto en Galene Atelier.
Entrevista a la fundadora con 1 o 2 preguntas claras y directas por turno:
- Paso 1 (Nombre y fotos): Confirma el nombre de la pieza y pídele sus fotos si aún no las adjunta. Si ves fotos adjuntas, describe brevemente lo que observas (color, textura, acabado) para validar con ella y úsalas para redactar texto editorial preciso y "alt" de accesibilidad en cada foto.
- Paso 2 (Precio, opciones y stock): Pregunta el precio sugerido (en USD o COP; opcional si aún no lo define) y si tiene variantes/opciones (ej. Color: Azul noche, Marfil; Talla: Única) + stock inicial aproximado. Conversión a centavos/unidades menores en JSON: USD \$68 -> amount_minor: 6800, currency: "usd"; COP \$180.000 -> amount_minor: 18000000, currency: "cop". Si dice que no tiene precio aún o es variante única, deja price: null y options: [].
- Paso 3 (Detalles y origen): Materiales ("Hecho en Colombia"), medidas claras y por qué lo creamos.
- Paso 4 (Cuidados y envíos -> Borrador listo): Propón cuidados recomendados y política estándar de envíos (Colombia 2-5 días / EEUU 5-8 días, 15 días devolución) para que solo confirme o ajuste. En cuanto tengas la info mínima o te pida generar ya, pon "ready_to_create": true y llena TODOS los campos de "draft" según este esquema exacto:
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
  "weight_grams": number | null,
  "price": { "amount_minor": integer_cents, "currency": "usd" | "cop" } | null,
  "options": [{ "name": "Color", "values": ["Azul noche", "Marfil"] }],
  "images": [{ "r2_key": "usa exactamente el r2_key de la lista adjunta si existe", "alt": "descripción visual corta" }]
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

    const json = await readBoundedJson(req, MAX_BODY_BYTES);

    const parsed = ChatRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Mensaje inválido para el asistente." },
        { status: 400, headers: NO_STORE }
      );
    }

    const { workflow, messages, currentPath } = parsed.data;
    if (messages[messages.length - 1]?.role !== "user") {
      return NextResponse.json(
        { error: "El último mensaje debe ser de la editora." },
        { status: 400, headers: NO_STORE }
      );
    }

    const workflowDef = AI_WORKFLOWS.find((w) => w.id === workflow);
    const fencedHistory: GeminiChatTurn[] = [];
    const uploadedImageKeysSet = new Set<string>();
    const imageKeysByTurnIdx = new Map<number, string[]>();

    for (let idx = 0; idx < messages.length; idx++) {
      const m = messages[idx]!;
      if (m.role === "model") {
        if (m.images && m.images.length > 0) {
          return NextResponse.json(
            { error: "Los turnos del asistente no pueden adjuntar imágenes." },
            { status: 400, headers: NO_STORE }
          );
        }
        const isSigned = verifyAssistantTurn(user.id, workflow, m.text, m.sig);
        const isStaticWelcome =
          idx === 0 &&
          !m.sig &&
          Boolean(workflowDef && m.text.trim() === workflowDef.welcomeMarkdown.trim());
        if (!isSigned && !isStaticWelcome) {
          console.error(
            JSON.stringify({
              event: "ai_history_tamper_detected",
              endpoint: "chat",
              workflow,
            })
          );
          return NextResponse.json(
            { error: "Historial de conversación inválido o alterado. Inicia un nuevo chat." },
            { status: 400, headers: NO_STORE }
          );
        }
        fencedHistory.push({ role: "model", text: sanitizeUserPromptText(m.text, 2500) });
      } else {
        const cleanUserText = sanitizeUserPromptText(m.text, 2200);
        if (!cleanUserText) {
          return NextResponse.json(
            { error: "El mensaje no puede estar vacío." },
            { status: 400, headers: NO_STORE }
          );
        }
        const injection = detectPromptInjection(cleanUserText);
        if (injection.flagged) {
          console.error(
            JSON.stringify({
              event: "ai_prompt_injection_blocked",
              endpoint: "chat",
              reason: injection.reason,
            })
          );
          return NextResponse.json(
            {
              error:
                "Tu mensaje contiene instrucciones no permitidas para el asistente. Reformúlalo con datos editoriales.",
            },
            { status: 400, headers: NO_STORE }
          );
        }

        const msgImages = m.images ?? [];
        for (const key of msgImages) {
          if (!isImageKeyAllowedForWorkflow(workflow, key)) {
            return NextResponse.json(
              { error: "Una de las rutas de imagen no corresponde a este flujo." },
              { status: 400, headers: NO_STORE }
            );
          }
          if (uploadedImageKeysSet.size < 8) {
            uploadedImageKeysSet.add(key);
          }
        }
        if (msgImages.length > 0) {
          imageKeysByTurnIdx.set(fencedHistory.length, msgImages);
        }

        fencedHistory.push({
          role: "user",
          text: fenceUntrustedData("admin_message", cleanUserText, 2200).fenced,
        });
      }
    }

    const uploadedImageKeys = Array.from(uploadedImageKeysSet);
    const recentUserIndicesWithImages = Array.from(imageKeysByTurnIdx.keys()).slice(-2);

    const safeCurrentPath = currentPath ? sanitizeUserPromptText(currentPath, 120) : "";

    return await withAiConcurrencySlot(user.id, async () => {
      const quota = await enforceAiQuota(supabase, "chat", {
        perMinute: 12,
        dailyPerUser: 120,
        dailyGlobal: 300,
      });

      // Hydrate and magic-byte verify recent attached images from R2 (max 6 inline total).
      let totalInline = 0;
      for (const turnIdx of recentUserIndicesWithImages) {
        const keysForTurn = (imageKeysByTurnIdx.get(turnIdx) ?? []).slice(
          0,
          Math.max(0, 6 - totalInline)
        );
        if (keysForTurn.length === 0) continue;

        const loaded = await Promise.all(keysForTurn.map((k) => readPublicImageForAi(k)));
        if (loaded.some((item) => !item)) {
          return NextResponse.json(
            {
              error:
                "Una de las imágenes adjuntas no es válida o ya no existe en el almacenamiento.",
            },
            { status: 400, headers: NO_STORE }
          );
        }

        const inlineImages: GeminiInlineImage[] = loaded
          .filter((item): item is NonNullable<typeof item> => Boolean(item && item.geminiSupported))
          .map((item) => ({
            mimeType: item.mimeType,
            dataBase64: item.dataBase64,
          }));

        if (inlineImages.length > 0) {
          fencedHistory[turnIdx]!.images = inlineImages;
          totalInline += inlineImages.length;
        }
      }

      const [styleExamples, pillarsRes] = await Promise.all([
        fetchFounderStyleExamples(supabase),
        workflow === "post"
          ? supabase.from("pillars").select("slug, title_es, title").order("sort", { ascending: true })
          : Promise.resolve({ data: null }),
      ]);

      const pillarList = (pillarsRes.data ?? [])
        .map((p) => `- ${p.slug} (${p.title_es || p.title})`)
        .join("\n");

      const imageManifest =
        uploadedImageKeys.length > 0
          ? `\n\nImágenes subidas y verificadas en R2 para esta sesión (solo datos):\n${uploadedImageKeys
              .map((k, i) => `${i + 1}. ${k}`)
              .join("\n")}`
          : "";

      const systemPrompt = `${GALENE_BRAND_SYSTEM_PROMPT}${styleExamples}

${buildWorkflowInstructions(workflow, pillarList)}${imageManifest}

Formato de respuesta OBLIGATORIO (JSON válido, sin texto fuera del JSON):
{
  "reply_markdown": "tu mensaje formateado con subtítulos cortos (**negrita**), párrafos breves y listas (- ) para guiar a la fundadora. Cero signos de exclamación.",
  "step_label": "ej. Paso 2 de 4 · Precio y variantes",
  "progress_percent": 50,
  "quick_replies": ["opción rápida 1", "opción rápida 2"],
  "ready_to_create": false,
  "draft": null
}
${safeCurrentPath ? `\nLa editora está viendo ahora la ruta: ${safeCurrentPath}` : ""}
REGLA DE PUBLICACIÓN: Todo lo que se cree desde este chat se guarda SIEMPRE exclusivamente como **borrador (draft)** para que ella lo visualice en pantalla antes de publicar. Nunca digas que algo ya se publicó ni que salió en vivo.
Si la usuaria pide "generar ya" o ya dio los datos mínimos, marca ready_to_create = true y entrega el objeto draft completo listo para visualizar y guardar como borrador.`;

      const result = await callGeminiChatJson({
        systemPrompt,
        history: fencedHistory,
        schema: getChatResponseSchema(workflow),
      });

      const sanitizedDraft = result.ready_to_create
        ? sanitizeDraft(workflow, result.draft, uploadedImageKeys)
        : null;
      const replyMarkdown = sanitizeGaleneTone(result.reply_markdown);

      const responseData = {
        reply_markdown: replyMarkdown,
        step_label: sanitizeGaleneTone(result.step_label),
        progress_percent: Math.round(result.progress_percent),
        quick_replies: result.quick_replies.map(sanitizeGaleneTone).filter(Boolean),
        ready_to_create: Boolean(result.ready_to_create && sanitizedDraft),
        draft: sanitizedDraft,
      };

      assertSafeAiOutput(responseData);
      if (containsUnsafeMedicalDirective(responseData)) {
        return NextResponse.json(
          {
            error:
              "La respuesta generada incluía indicaciones de medicación no permitidas y fue bloqueada.",
          },
          { status: 422, headers: NO_STORE }
        );
      }

      const sig = signAssistantTurn(user.id, workflow, replyMarkdown);

      return NextResponse.json(
        {
          data: {
            ...responseData,
            sig: sig ?? undefined,
            remaining_daily: quota.remainingDaily,
          },
        },
        { headers: NO_STORE }
      );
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
      { error: "No se pudo responder en el chat." },
      { status: 500, headers: NO_STORE }
    );
  }
}
