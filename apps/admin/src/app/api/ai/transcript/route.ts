import { z } from "zod";
import { NextResponse } from "next/server";
import type { Json } from "@galene/shared";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  callGeminiJson,
  GALENE_BRAND_SYSTEM_PROMPT,
  GeminiError,
  isGeminiConfigured,
  sanitizeGaleneTone,
} from "@/lib/ai/gemini";
import {
  AiSecurityError,
  assertAiPostRequest,
  assertSafeAiOutput,
  containsUnsafeMedicalDirective,
  detectPromptInjection,
  enforceAiQuota,
  fenceUntrustedData,
  readBoundedJson,
  sanitizeUserPromptText,
  withAiConcurrencySlot,
} from "@/lib/ai/security";

const MAX_BODY_BYTES = 24_576;
const NO_STORE = { "Cache-Control": "private, no-store" };

const CueInputSchema = z
  .object({
    startMs: z.number().int().min(0).max(14_400_000),
    endMs: z.number().int().min(100).max(14_400_000),
    text: z.string().trim().min(1).max(320),
    text_en: z.string().trim().max(320).optional(),
  })
  .strict();

const FromTextSchema = z
  .object({
    mode: z.literal("from_text"),
    transcriptEs: z.string().trim().min(3).max(12_000),
    durationSeconds: z.number().int().min(5).max(14_400).optional(),
    includeEnglish: z.boolean().optional(),
    targetType: z.enum(["video", "post"]).optional(),
    targetId: z.string().uuid().optional(),
  })
  .strict();

const TranslateCuesSchema = z
  .object({
    mode: z.literal("translate_cues"),
    cues: z.array(CueInputSchema).min(1).max(240),
    targetType: z.enum(["video", "post"]).optional(),
    targetId: z.string().uuid().optional(),
  })
  .strict();

const RequestSchema = z.discriminatedUnion("mode", [
  FromTextSchema,
  TranslateCuesSchema,
]);

const GeminiCueSchema = z.object({
  text: z.string().min(1).max(220),
  text_en: z.string().max(220).optional(),
  weight: z.number().min(0.2).max(10).optional(),
});

const GeminiFromTextResponseSchema = z.object({
  cues: z.array(GeminiCueSchema).min(1).max(200),
});

const GeminiTranslateResponseSchema = z.object({
  translations: z.array(z.string().min(1).max(320)).min(1).max(240),
});

type GeminiFromTextRes = z.infer<typeof GeminiFromTextResponseSchema>;
type GeminiTranslateRes = z.infer<typeof GeminiTranslateResponseSchema>;

export interface GeneratedTranscriptWord {
  word: string;
  startMs: number;
  endMs: number;
}

export interface GeneratedTranscriptCue {
  startMs: number;
  endMs: number;
  text: string;
  text_en?: string;
  words: GeneratedTranscriptWord[];
}

function buildWordsForCue(text: string, startMs: number, endMs: number): GeneratedTranscriptWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const totalWeight = tokens.reduce((sum, w) => sum + Math.max(2, w.length), 0);
  const span = Math.max(200, endMs - startMs);
  let cursor = startMs;
  return tokens.map((word, idx) => {
    const share = (Math.max(2, word.length) / totalWeight) * span;
    const wStart = Math.round(cursor);
    const wEnd = idx === tokens.length - 1 ? endMs : Math.round(cursor + share);
    cursor += share;
    return { word, startMs: wStart, endMs: Math.max(wStart + 40, wEnd) };
  });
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
    const parsed = RequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Solicitud inválida para generar subtítulos." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (parsed.data.mode === "from_text") {
      const inj = detectPromptInjection(parsed.data.transcriptEs);
      if (inj.flagged) {
        return NextResponse.json(
          { error: "El texto contiene instrucciones no permitidas." },
          { status: 400, headers: NO_STORE }
        );
      }
    }

    await enforceAiQuota(supabase, user.id);

    let cues: GeneratedTranscriptCue[] = [];

    if (parsed.data.mode === "from_text") {
      const cleanText = sanitizeUserPromptText(parsed.data.transcriptEs);
      const includeEnglish = Boolean(parsed.data.includeEnglish);
      const totalMs = (parsed.data.durationSeconds ?? Math.max(30, Math.round(cleanText.split(/\s+/).length * 0.42))) * 1000;

      const userPrompt = [
        `Divide el siguiente guion o transcripción en frases cortas de subtítulo en español (máximo 12 palabras por frase, ideales para leer en dos líneas y para karaoke palabra por palabra).`,
        includeEnglish
          ? `Incluye también "text_en" con la traducción natural y serena al inglés de cada frase.`
          : `No incluyas "text_en".`,
        `Devuelve JSON con { "cues": [{ "text": string${includeEnglish ? ', "text_en": string' : ""}, "weight": number }] }.`,
        fenceUntrustedData("spanish_transcript", cleanText),
      ].join("\n\n");

      const aiRes = await withAiConcurrencySlot(user.id, () =>
        callGeminiJson<GeminiFromTextRes>({
          systemPrompt: GALENE_BRAND_SYSTEM_PROMPT,
          userPrompt,
          schema: GeminiFromTextResponseSchema,
          temperature: 0.2,
        })
      );

      const totalWeight = aiRes.cues.reduce(
        (sum, c) => sum + (c.weight ?? Math.max(1, c.text.split(/\s+/).length)),
        0
      );
      let cursorMs = 0;

      cues = aiRes.cues.map((c, idx) => {
        const cleanEs = sanitizeGaleneTone(c.text);
        if (containsUnsafeMedicalDirective(cleanEs)) {
          throw new AiSecurityError("El resultado contiene directivas médicas no permitidas.", 422);
        }
        assertSafeAiOutput(cleanEs);

        const w = c.weight ?? Math.max(1, cleanEs.split(/\s+/).length);
        const span = (w / Math.max(1, totalWeight)) * totalMs;
        const startMs = Math.round(cursorMs);
        const endMs = idx === aiRes.cues.length - 1 ? totalMs : Math.round(cursorMs + span);
        cursorMs += span;

        const cleanEn = c.text_en ? sanitizeGaleneTone(c.text_en) : undefined;
        if (cleanEn) assertSafeAiOutput(cleanEn);

        return {
          startMs,
          endMs: Math.max(startMs + 400, endMs),
          text: cleanEs,
          ...(cleanEn ? { text_en: cleanEn } : {}),
          words: buildWordsForCue(cleanEs, startMs, Math.max(startMs + 400, endMs)),
        };
      });
    } else {
      const sourceLines = parsed.data.cues.map((c) => sanitizeUserPromptText(c.text));
      const userPrompt = [
        `Traduce cada una de las siguientes ${sourceLines.length} líneas de subtítulo del español al inglés manteniendo la voz serena y adulta de Galene (sin signos de exclamación).`,
        `Devuelve JSON con { "translations": string[] } con exactamente ${sourceLines.length} elementos en el mismo orden.`,
        fenceUntrustedData("spanish_cues", JSON.stringify(sourceLines)),
      ].join("\n\n");

      const aiRes = await withAiConcurrencySlot(user.id, () =>
        callGeminiJson<GeminiTranslateRes>({
          systemPrompt: GALENE_BRAND_SYSTEM_PROMPT,
          userPrompt,
          schema: GeminiTranslateResponseSchema,
          temperature: 0.2,
        })
      );

      cues = parsed.data.cues.map((c, idx) => {
        const enText = sanitizeGaleneTone(aiRes.translations[idx] ?? c.text_en ?? c.text);
        assertSafeAiOutput(enText);
        return {
          startMs: c.startMs,
          endMs: c.endMs,
          text: c.text,
          text_en: enText,
          words: buildWordsForCue(c.text, c.startMs, c.endMs),
        };
      });
    }

    // Optional draft persistence onto the target video or post (never auto-publishes)
    if (parsed.data.targetType && parsed.data.targetId) {
      const jsonCues = cues as unknown as Json;
      const { error: updateErr } =
        parsed.data.targetType === "video"
          ? await supabase
              .from("videos")
              .update({ transcript_cues: jsonCues })
              .eq("id", parsed.data.targetId)
          : await supabase
              .from("posts")
              .update({ transcript_cues: jsonCues })
              .eq("id", parsed.data.targetId);

      if (updateErr) {
        return NextResponse.json(
          { error: "Se generaron los subtítulos pero no se pudieron guardar en el borrador." },
          { status: 500, headers: NO_STORE }
        );
      }
    }

    return NextResponse.json({ cues }, { status: 200, headers: NO_STORE });
  } catch (err) {
    if (err instanceof AiSecurityError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: NO_STORE });
    }
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: NO_STORE });
    }
    console.error(JSON.stringify({ event: "ai_transcript_error" }));
    return NextResponse.json(
      { error: "No fue posible generar la transcripción en este momento." },
      { status: 500, headers: NO_STORE }
    );
  }
}
