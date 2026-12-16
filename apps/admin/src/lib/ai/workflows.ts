import { z } from "zod";
import { SAFE_AI_IMAGE_KEY_REGEX } from "@/lib/media/storage";

export const SafeAiImageKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(SAFE_AI_IMAGE_KEY_REGEX, "Ruta de imagen inválida");

export const AiWorkflowIdSchema = z.enum([
  "product",
  "post",
  "newsletter",
  "testimonial",
  "seo",
  "general",
]);

export type AiWorkflowId = z.infer<typeof AiWorkflowIdSchema>;

export const LeafPostBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), text: z.string().trim().min(1).max(3000) }).strict(),
  z
    .object({
      type: z.literal("heading"),
      level: z.union([z.literal(2), z.literal(3)]),
      text: z.string().trim().min(1).max(200),
    })
    .strict(),
  z.object({ type: z.literal("quote"), text: z.string().trim().min(1).max(1000) }).strict(),
  z
    .object({
      type: z.literal("list"),
      items: z.array(z.string().trim().min(1).max(400)).min(1).max(20),
    })
    .strict(),
]);

export const SafeEmailBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: z.string().trim().min(1).max(200) }).strict(),
  z.object({ type: z.literal("paragraph"), text: z.string().trim().min(1).max(2500) }).strict(),
  z.object({ type: z.literal("quote"), text: z.string().trim().min(1).max(800) }).strict(),
  z
    .object({
      type: z.literal("list"),
      items: z.array(z.string().trim().min(1).max(350)).min(1).max(12),
    })
    .strict(),
  z
    .object({
      type: z.literal("button"),
      label: z.string().trim().min(1).max(60),
      url: z.string().trim().min(1).max(500),
      style: z.enum(["midnight", "gold"]).optional(),
    })
    .strict(),
  z.object({ type: z.literal("divider") }).strict(),
]);

export const ProductDraftSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(4000),
    why_we_made_it: z.string().trim().max(2000).default(""),
    characteristics: z
      .array(
        z
          .object({
            label: z.string().trim().min(1).max(120),
            value: z.string().trim().min(1).max(400),
          })
          .strict()
      )
      .max(12)
      .default([]),
    measurements: z.string().trim().max(1500).default(""),
    care_instructions: z.string().trim().max(2000).default(""),
    shipping_returns_policy: z.string().trim().max(2000).default(""),
    seo_title: z.string().trim().min(1).max(80),
    seo_description: z.string().trim().min(1).max(160),
    stock: z.number().int().min(0).max(100_000).nullable().optional(),
    weight_grams: z.number().int().min(0).max(100_000).nullable().optional(),
    price: z
      .object({
        amount_minor: z.number().int().min(50).max(10_000_000_000),
        currency: z.enum(["usd", "cop"]),
      })
      .strict()
      .nullable()
      .optional(),
    options: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(60),
            values: z.array(z.string().trim().min(1).max(60)).min(1).max(12),
          })
          .strict()
      )
      .max(3)
      .default([]),
    images: z
      .array(
        z
          .object({
            r2_key: SafeAiImageKeySchema,
            alt: z.string().trim().max(200).default(""),
          })
          .strict()
      )
      .max(8)
      .default([]),
  })
  .strict();

export const PostDraftSchema = z
  .object({
    post_type: z.enum(["article", "episode", "video"]).default("article"),
    pillar: z.string().trim().min(1).max(60).default("calma"),
    cover_key: SafeAiImageKeySchema.nullable().optional(),
    title_es: z.string().trim().min(1).max(200),
    excerpt_es: z.string().trim().min(1).max(400),
    body_es: z.array(LeafPostBlockSchema).min(1).max(20),
    title_en: z.string().trim().min(1).max(200),
    excerpt_en: z.string().trim().min(1).max(400),
    body_en: z.array(LeafPostBlockSchema).min(1).max(20),
    seo_title: z.string().trim().min(1).max(80),
    seo_description: z.string().trim().min(1).max(160),
  })
  .strict();

export const NewsletterDraftSchema = z
  .object({
    subject: z.string().trim().min(1).max(140),
    blocks: z.array(SafeEmailBlockSchema).min(2).max(14),
  })
  .strict();

export const TestimonialDraftSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    quote_es: z.string().trim().min(1).max(400),
    quote_en: z.string().trim().max(400).default(""),
    context_es: z.string().trim().max(120).default(""),
    context_en: z.string().trim().max(120).default(""),
    tone: z.enum(["noche", "bruma", "alba", "piedra", "pizarra"]).default("noche"),
    image_key: SafeAiImageKeySchema.nullable().optional(),
  })
  .strict();

export const SeoDraftSchema = z
  .object({
    og_image_key: SafeAiImageKeySchema.nullable().optional(),
    es: z
      .object({
        home_title: z.string().trim().min(1).max(120),
        home_description: z.string().trim().min(1).max(160),
        title_template: z.string().trim().min(1).max(80).default("%s · Galene"),
        site_name: z.string().trim().min(1).max(60).default("Galene"),
      })
      .strict(),
    en: z
      .object({
        home_title: z.string().trim().min(1).max(120),
        home_description: z.string().trim().min(1).max(160),
        title_template: z.string().trim().min(1).max(80).default("%s · Galene"),
        site_name: z.string().trim().min(1).max(60).default("Galene"),
      })
      .strict(),
  })
  .strict();

export type ProductDraft = z.infer<typeof ProductDraftSchema>;
export type PostDraft = z.infer<typeof PostDraftSchema>;
export type NewsletterDraft = z.infer<typeof NewsletterDraftSchema>;
export type TestimonialDraft = z.infer<typeof TestimonialDraftSchema>;
export type SeoDraft = z.infer<typeof SeoDraftSchema>;

export type AnyWorkflowDraft =
  | ProductDraft
  | PostDraft
  | NewsletterDraft
  | TestimonialDraft
  | SeoDraft;

export interface AiWorkflowDefinition {
  id: AiWorkflowId;
  label: string;
  shortDesc: string;
  routePrefixes: string[];
  welcomeMarkdown: string;
  initialStepLabel: string;
  quickReplies: string[];
}

export const AI_WORKFLOWS: AiWorkflowDefinition[] = [
  {
    id: "product",
    label: "Producto Galene",
    shortDesc: "Fotos, precio, variantes, historia, cuidados, envíos y SEO.",
    routePrefixes: ["/products", "/inventory", "/orders"],
    initialStepLabel: "Paso 1 de 4 · Nombre y fotos",
    welcomeMarkdown: [
      "Armemos juntas este producto en 4 pasos simples (siempre queda en **borrador** hasta que lo apruebes).",
      "**Paso 1:** ¿Cómo se llama el producto y qué fotos tienes?",
      "- Puedes adjuntar una o varias fotos ahora mismo con el botón de imagen abajo (yo las analizo para sugerir texto y descripción).",
    ].join("\n\n"),
    quickReplies: [
      "Antifaz de seda mulberry hecho en Colombia",
      "Funda de almohada en seda y lino",
      "Bruma nocturna natural",
    ],
  },
  {
    id: "post",
    label: "Publicación (ES + EN)",
    shortDesc: "Guía, artículo o episodio bilingüe listo para Diario de las 4am.",
    routePrefixes: ["/posts", "/videos", "/podcast", "/comments"],
    initialStepLabel: "Paso 1 de 4 · Idea y enfoque",
    welcomeMarkdown: [
      "Creemos juntas una publicación para **Diario de las 4am** en español e inglés.",
      "**Paso 1:** ¿De qué tema quieres hablar y en qué formato?",
      "- Si quieres incluir portada, también puedes adjuntar la imagen aquí abajo.",
    ].join("\n\n"),
    quickReplies: [
      "Artículo sobre despertar a las 4am",
      "Notas para un episodio de podcast",
      "Guía práctica de descanso sin pantallas",
    ],
  },
  {
    id: "newsletter",
    label: "Newsletter",
    shortDesc: "Carta semanal con asunto y bloques listos para enviar por Resend.",
    routePrefixes: ["/newsletter", "/settings/templates"],
    initialStepLabel: "Paso 1 de 3 · Propósito del correo",
    welcomeMarkdown: [
      "Vamos a redactar un correo para tu comunidad o lista de espera usando los bloques de **Galene**.",
      "**Paso 1:** ¿Qué quieres contarles hoy y a quién va dirigido?",
    ].join("\n\n"),
    quickReplies: [
      "Carta íntima de bienvenida a la lista de espera",
      "Anunciar un nuevo artículo del Diario",
      "Novedad de producto hecho en Colombia",
    ],
  },
  {
    id: "testimonial",
    label: "Testimonio",
    shortDesc: "Historia real para la sección de generaciones en ES + EN.",
    routePrefixes: ["/testimonials"],
    initialStepLabel: "Paso 1 de 2 · Quién y qué vivió",
    welcomeMarkdown: [
      "Sumemos un testimonio nuevo para la página principal (ES + EN).",
      "**Paso 1:** Cuéntame el nombre de la persona, su ciudad o edad aproximada, y qué cambió en sus noches.",
      "- Si tienes su foto para la tarjeta, puedes adjuntarla abajo.",
    ].join("\n\n"),
    quickReplies: [
      "Lectora en Bogotá, 46 años, dejó de mirar el reloj",
      "Clienta del antifaz de seda en Medellín",
    ],
  },
  {
    id: "seo",
    label: "SEO del sitio",
    shortDesc: "Título de inicio, descripción en Google e imagen social ES + EN.",
    routePrefixes: ["/pages", "/analytics"],
    initialStepLabel: "Paso 1 de 2 · Mensaje en Google",
    welcomeMarkdown: [
      "Definamos cómo aparece **galenesleep.com** en Google y al compartir enlaces por WhatsApp.",
      "**Paso 1:** ¿Qué propuesta principal quieres priorizar en el título y descripción?",
      "- Puedes adjuntar la imagen OG (1200×630) abajo si quieres guardarla en el borrador.",
    ].join("\n\n"),
    quickReplies: [
      "Enfocar en Diario de las 4am y descanso femenino",
      "Incluir Galene Atelier y objetos hechos en Colombia",
    ],
  },
  {
    id: "general",
    label: "Pregunta libre",
    shortDesc: "Lluvia de ideas, tono de marca, traducciones o revisión de textos.",
    routePrefixes: [],
    initialStepLabel: "Asistente editorial Galene",
    welcomeMarkdown: [
      "Estoy aquí para ayudarte con cualquier texto, traducción o duda sobre la voz de **Galene**.",
      "¿En qué trabajamos?",
    ].join("\n\n"),
    quickReplies: [
      "Dame 5 ideas de artículos para mujeres 35–50",
      "Revisa si este texto suena Galene",
      "Ayúdame con una respuesta delicada a una lectora",
    ],
  },
];

export function recommendedWorkflowForPath(pathname: string): AiWorkflowId {
  for (const wf of AI_WORKFLOWS) {
    if (wf.routePrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      return wf.id;
    }
  }
  return "general";
}
