export interface TranscriptWord {
  word: string;
  startMs: number;
  endMs: number;
}

export interface TranscriptCue {
  startMs: number;
  endMs: number;
  text: string;
  text_en?: string;
  words?: TranscriptWord[];
}

/**
 * Safely parses `transcript_cues` JSONB from Supabase into validated timed cues.
 */
export function parseTranscriptCues(raw: unknown): TranscriptCue[] {
  if (!Array.isArray(raw)) return [];
  const cues: TranscriptCue[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const startMs = typeof obj.startMs === "number" && Number.isFinite(obj.startMs) ? obj.startMs : null;
    const endMs = typeof obj.endMs === "number" && Number.isFinite(obj.endMs) ? obj.endMs : null;
    const text = typeof obj.text === "string" ? obj.text.trim() : "";
    if (startMs === null || endMs === null || !text) continue;

    const text_en = typeof obj.text_en === "string" && obj.text_en.trim() ? obj.text_en.trim() : undefined;
    let words: TranscriptWord[] | undefined;
    if (Array.isArray(obj.words)) {
      const parsedWords: TranscriptWord[] = [];
      for (const w of obj.words) {
        if (!w || typeof w !== "object" || Array.isArray(w)) continue;
        const wo = w as Record<string, unknown>;
        if (
          typeof wo.word === "string" &&
          typeof wo.startMs === "number" &&
          typeof wo.endMs === "number"
        ) {
          parsedWords.push({ word: wo.word, startMs: wo.startMs, endMs: wo.endMs });
        }
      }
      if (parsedWords.length > 0) words = parsedWords;
    }

    cues.push({ startMs, endMs, text, text_en, words });
  }
  return cues;
}
