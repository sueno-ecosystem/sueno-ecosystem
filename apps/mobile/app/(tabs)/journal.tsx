import { TRIGGER_TAGS, type TriggerTagSlug } from "@galene/shared";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { JournalComposerModal } from "@/components/JournalComposerModal";
import { GaleneColors } from "@/constants/theme";
import { TRIGGER_TAG_LABELS, useLocale } from "@/lib/i18n";
import {
  addJournalEntry,
  deleteJournalEntry,
  loadJournalEntries,
  type JournalEntry,
  type JournalMood,
} from "@/lib/journal";

const MOOD_LABELS: Record<JournalMood, { es: string; en: string }> = {
  awake: { es: "Despierta", en: "Awake" },
  restless: { es: "Inquieta", en: "Restless" },
  calm: { es: "En calma", en: "Calm" },
  relieved: { es: "Más liviana", en: "Lighter" },
};

function formatDate(iso: string, isEn: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(isEn ? "en-US" : "es-CO", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function JournalScreen() {
  const { isEn } = useLocale();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [activeTag, setActiveTag] = useState<TriggerTagSlug | "all">("all");
  const [composerOpen, setComposerOpen] = useState(false);

  const refresh = useCallback(() => {
    loadJournalEntries().then(setEntries).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const filtered = useMemo(() => {
    if (activeTag === "all") return entries;
    return entries.filter((e) => e.tags.includes(activeTag));
  }, [entries, activeTag]);

  const confirmDelete = (id: string) => {
    Alert.alert(
      isEn ? "Delete entry" : "Eliminar entrada",
      isEn
        ? "This note is stored only on this phone. Removing it cannot be undone."
        : "Esta nota vive solo en tu teléfono. Si la eliminas, no se puede recuperar.",
      [
        { text: isEn ? "Cancel" : "Cancelar", style: "cancel" },
        {
          text: isEn ? "Delete" : "Eliminar",
          style: "destructive",
          onPress: () => {
            deleteJournalEntry(id).then(setEntries).catch(() => {});
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.title}>
            {isEn ? "My 4am Journal" : "Mi Diario de las 4am"}
          </Text>
          <Text style={styles.subtitle}>
            {isEn
              ? "Stored only on this device · Never uploaded"
              : "Solo en este dispositivo · Nunca sale de aquí"}
          </Text>
        </View>
        <Pressable
          onPress={() => setComposerOpen(true)}
          style={({ pressed }) => [styles.newBtn, pressed && styles.pressed]}
        >
          <Text style={styles.newBtnText}>
            {isEn ? "+ Write" : "+ Escribir"}
          </Text>
        </Pressable>
      </View>

      {/* Tag filter bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}
      >
        <Pressable
          onPress={() => setActiveTag("all")}
          style={[styles.filterChip, activeTag === "all" && styles.filterChipActive]}
        >
          <Text
            style={[
              styles.filterText,
              activeTag === "all" && styles.filterTextActive,
            ]}
          >
            {isEn ? `All (${entries.length})` : `Todas (${entries.length})`}
          </Text>
        </Pressable>

        {TRIGGER_TAGS.map((tag) => {
          const active = activeTag === tag.slug;
          const label = TRIGGER_TAG_LABELS[tag.slug];
          return (
            <Pressable
              key={tag.slug}
              onPress={() => setActiveTag(tag.slug)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {isEn ? label.en : label.es}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {entries.length === 0
                ? isEn
                  ? "Your quiet space is ready."
                  : "Tu espacio en calma está listo."
                : isEn
                  ? "No entries with this trigger."
                  : "No hay entradas con este detonante."}
            </Text>
            <Text style={styles.emptySub}>
              {isEn
                ? "Everything you write here stays encrypted on your phone and never reaches our servers."
                : "Todo lo que escribas aquí se queda en tu teléfono y nunca llega a nuestros servidores."}
            </Text>
            {entries.length === 0 && (
              <Pressable
                onPress={() => setComposerOpen(true)}
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnText}>
                  {isEn ? "Write your first note" : "Escribir mi primera nota"}
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          filtered.map((entry) => (
            <View key={entry.id} style={styles.card}>
              <View style={styles.cardMeta}>
                <Text style={styles.cardDate}>
                  {formatDate(entry.createdAt, isEn)}
                </Text>
                <View style={styles.moodPill}>
                  <Text style={styles.moodText}>
                    {isEn
                      ? MOOD_LABELS[entry.mood].en
                      : MOOD_LABELS[entry.mood].es}
                  </Text>
                </View>
              </View>

              <Text style={styles.cardText}>{entry.text}</Text>

              {entry.tags.length > 0 && (
                <View style={styles.tagRow}>
                  {entry.tags.map((slug) => (
                    <View key={slug} style={styles.tagPill}>
                      <Text style={styles.tagText}>
                        {isEn
                          ? TRIGGER_TAG_LABELS[slug].en
                          : TRIGGER_TAG_LABELS[slug].es}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <Pressable
                onPress={() => confirmDelete(entry.id)}
                style={styles.deleteRow}
              >
                <Text style={styles.deleteText}>
                  {isEn ? "Delete" : "Eliminar"}
                </Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      <JournalComposerModal
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSave={async (input) => {
          const updated = await addJournalEntry(input);
          setEntries(updated);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.nocheDeep,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  title: {
    color: GaleneColors.marfil,
    fontSize: 22,
    fontWeight: "500",
  },
  subtitle: {
    marginTop: 2,
    color: GaleneColors.brumaMuted,
    fontSize: 12,
  },
  newBtn: {
    backgroundColor: GaleneColors.marfil,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
  },
  newBtnText: {
    color: GaleneColors.nocheDeep,
    fontSize: 13,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.75,
  },
  filterScroll: {
    maxHeight: 46,
    marginBottom: 8,
  },
  filterContent: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: "center",
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    backgroundColor: GaleneColors.surface,
  },
  filterChipActive: {
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.lunaGlow,
  },
  filterText: {
    color: GaleneColors.bruma,
    fontSize: 12,
  },
  filterTextActive: {
    color: GaleneColors.marfil,
    fontWeight: "500",
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
    gap: 12,
  },
  emptyCard: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 28,
    alignItems: "center",
    marginTop: 20,
  },
  emptyTitle: {
    color: GaleneColors.marfil,
    fontSize: 19,
    textAlign: "center",
  },
  emptySub: {
    marginTop: 10,
    color: GaleneColors.brumaMuted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  emptyBtn: {
    marginTop: 20,
    backgroundColor: GaleneColors.luna,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  emptyBtnText: {
    color: GaleneColors.nocheDeep,
    fontSize: 13,
    fontWeight: "600",
  },
  card: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 16,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  cardDate: {
    color: GaleneColors.brumaMuted,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  moodPill: {
    backgroundColor: GaleneColors.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  moodText: {
    color: GaleneColors.bruma,
    fontSize: 11,
  },
  cardText: {
    color: GaleneColors.marfil,
    fontSize: 15,
    lineHeight: 23,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
  },
  tagPill: {
    backgroundColor: GaleneColors.lunaGlow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: {
    color: GaleneColors.lunaSoft,
    fontSize: 11,
  },
  deleteRow: {
    marginTop: 12,
    alignSelf: "flex-end",
  },
  deleteText: {
    color: GaleneColors.brumaMuted,
    fontSize: 12,
  },
});
