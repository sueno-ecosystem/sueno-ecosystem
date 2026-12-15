/**
 * On-device private 4am Journal storage.
 * HARD RULE #1: Journal text NEVER leaves the device.
 * No Supabase table, no analytics, no remote logging of journal input.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TriggerTagSlug } from "@galene/shared";

const JOURNAL_STORAGE_KEY = "galene_private_journal_entries_v1";

export type JournalMood = "awake" | "restless" | "calm" | "relieved";

export interface JournalEntry {
  id: string;
  createdAt: string;
  text: string;
  tags: TriggerTagSlug[];
  mood: JournalMood;
}

export async function loadJournalEntries(): Promise<JournalEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is JournalEntry =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as JournalEntry).id === "string" &&
          typeof (item as JournalEntry).text === "string"
      )
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}

async function persistEntries(entries: JournalEntry[]): Promise<void> {
  await AsyncStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(entries));
}

export async function addJournalEntry(input: {
  text: string;
  tags: TriggerTagSlug[];
  mood: JournalMood;
}): Promise<JournalEntry[]> {
  const existing = await loadJournalEntries();
  const entry: JournalEntry = {
    id: `j_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    text: input.text.trim(),
    tags: input.tags,
    mood: input.mood,
  };
  const next = [entry, ...existing];
  await persistEntries(next);
  return next;
}

export async function deleteJournalEntry(id: string): Promise<JournalEntry[]> {
  const existing = await loadJournalEntries();
  const next = existing.filter((e) => e.id !== id);
  await persistEntries(next);
  return next;
}

export async function clearAllLocalJournalEntries(): Promise<void> {
  await AsyncStorage.removeItem(JOURNAL_STORAGE_KEY);
}
