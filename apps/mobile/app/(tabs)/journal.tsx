import { TRIGGER_TAGS, type TriggerTagSlug } from "@galene/shared";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MemberTopBar } from "@/components/MemberTopBar";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [saving, setSaving] = useState(false);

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

  const activeFilterLabel =
    activeTag === "all"
      ? isEn
        ? `All nights (${entries.length})`
        : `Todas las noches (${entries.length})`
      : isEn
        ? TRIGGER_TAG_LABELS[activeTag].en
        : TRIGGER_TAG_LABELS[activeTag].es;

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

  const handleInlineSave = async () => {
    const clean = draftText.trim();
    if (!clean || saving) return;
    setSaving(true);
    try {
      const updated = await addJournalEntry({
        text: clean,
        mood: "calm",
        tags: [],
      });
      setEntries(updated);
      setDraftText("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <MemberTopBar />
      <View style={styles.topHeader}>
        <Text style={styles.kicker}>
          {isEn ? "PRIVATE · ON THIS PHONE" : "PRIVADO · EN ESTE TELÉFONO"}
        </Text>
        <Text style={styles.title}>
          {isEn ? "The 4am Journal" : "Diario de las 4am"}
        </Text>
        <Text style={styles.lead}>
          {isEn
            ? "Everything stays locally on this device. Never uploaded."
            : "Todo se queda solo en este teléfono. Nunca se sube."}
        </Text>
      </View>

      {/* Side-to-side secondary ring */}
      <View style={styles.ringBandWrap}>
        <Image
          source={require("@/assets/images/galene-ring-top.webp")}
          style={styles.ringBandImg}
          resizeMode="cover"
        />
      </View>

      {/* Inline Midnight 4am Composer */}
      <View style={styles.composerWrap}>
        <View style={styles.composerCard}>
          <Text style={styles.composerPrompt}>
            {isEn
              ? "What are you carrying tonight?"
              : "¿Qué estás cargando esta noche?"}
          </Text>
          <TextInput
            value={draftText}
            onChangeText={setDraftText}
            multiline
            placeholder={
              isEn
                ? "Leave it here without judging or fixing it tonight..."
                : "Déjalo aquí, sin juzgarlo ni buscar soluciones ahora..."
            }
            placeholderTextColor={GaleneColors.bruma}
            style={styles.composerInput}
          />
          <View style={styles.composerFooter}>
            <Text style={styles.composerPrivacy}>
              {isEn
                ? "Local only · never uploaded"
                : "Solo local · nunca se sube"}
            </Text>
            <Pressable
              onPress={handleInlineSave}
              disabled={!draftText.trim() || saving}
              style={({ pressed }) => [
                styles.savePill,
                (!draftText.trim() || saving) && { opacity: 0.45 },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.savePillText}>
                {isEn ? "Save" : "Guardar"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Clean filter dropdown instead of scrolling tag clutter */}
      <View style={styles.filterWrap}>
        <Pressable
          onPress={() => setFilterOpen((v) => !v)}
          style={styles.filterTrigger}
        >
          <Text style={styles.filterTriggerLabel}>
            {isEn ? "Filter: " : "Filtrar: "}
            <Text style={styles.filterTriggerValue}>{activeFilterLabel}</Text>
          </Text>
          <Text style={styles.chevron}>{filterOpen ? "▴" : "▾"}</Text>
        </Pressable>

        {filterOpen && (
          <ScrollView style={styles.filterMenu} nestedScrollEnabled>
            <Pressable
              onPress={() => {
                setActiveTag("all");
                setFilterOpen(false);
              }}
              style={[
                styles.filterOption,
                activeTag === "all" && styles.filterOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.filterOptionText,
                  activeTag === "all" && styles.filterOptionTextActive,
                ]}
              >
                {isEn
                  ? `All nights (${entries.length})`
                  : `Todas las noches (${entries.length})`}
              </Text>
              {activeTag === "all" ? <Text style={styles.check}>✓</Text> : null}
            </Pressable>

            {TRIGGER_TAGS.map((tag) => {
              const active = activeTag === tag.slug;
              const label = TRIGGER_TAG_LABELS[tag.slug];
              return (
                <Pressable
                  key={tag.slug}
                  onPress={() => {
                    setActiveTag(tag.slug);
                    setFilterOpen(false);
                  }}
                  style={[
                    styles.filterOption,
                    active && styles.filterOptionActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterOptionText,
                      active && styles.filterOptionTextActive,
                    ]}
                  >
                    {isEn ? label.en : label.es}
                  </Text>
                  {active ? <Text style={styles.check}>✓</Text> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyWrap}>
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
                ? "Everything you write here stays on your phone and never reaches our servers."
                : "Todo lo que escribas aquí se queda en tu teléfono y nunca llega a nuestros servidores."}
            </Text>
          </View>
        ) : (
          filtered.map((entry) => (
            <View key={entry.id} style={styles.entryRow}>
              <View style={styles.cardMeta}>
                <Text style={styles.cardDate}>
                  {formatDate(entry.createdAt, isEn)}
                </Text>
                <Text style={styles.moodLabel}>
                  {isEn
                    ? MOOD_LABELS[entry.mood].en
                    : MOOD_LABELS[entry.mood].es}
                </Text>
              </View>

              <Text style={styles.cardText}>{entry.text}</Text>

              {entry.tags.length > 0 && (
                <View style={styles.tagRow}>
                  {entry.tags.map((slug) => (
                    <Text key={slug} style={styles.tagText}>
                      ·{" "}
                      {isEn
                        ? TRIGGER_TAG_LABELS[slug].en
                        : TRIGGER_TAG_LABELS[slug].es}
                    </Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  topHeader: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 10,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 9.5,
    letterSpacing: 2.1,
    textAlign: "center",
    marginBottom: 4,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.noche,
    fontSize: 34,
    lineHeight: 37,
    textAlign: "center",
  },
  lead: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: "center",
    maxWidth: 270,
  },
  ringBandWrap: {
    width: "100%",
    marginVertical: 6,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "104%",
    height: 40,
    alignSelf: "center",
  },
  composerWrap: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  composerCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  composerPrompt: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 20,
    lineHeight: 24,
  },
  composerInput: {
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(233, 205, 146, 0.38)",
    backgroundColor: "rgba(246, 241, 233, 0.06)",
    padding: 12,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 13,
    textAlignVertical: "top",
  },
  composerFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  composerPrivacy: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 10.5,
  },
  savePill: {
    backgroundColor: GaleneColors.lunaSoft,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  savePillText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.noche,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.72,
  },
  filterWrap: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  filterTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  filterTriggerLabel: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13,
  },
  filterTriggerValue: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
  },
  chevron: {
    color: GaleneColors.marea,
    fontSize: 13,
  },
  filterMenu: {
    marginTop: 8,
    maxHeight: 240,
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
  },
  filterOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  filterOptionActive: {
    backgroundColor: GaleneColors.marfilSoft,
  },
  filterOptionText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
  },
  filterOptionTextActive: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
  },
  check: {
    color: GaleneColors.lunaDark,
    fontSize: 13,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 116,
  },
  emptyWrap: {
    paddingVertical: 56,
    alignItems: "center",
  },
  emptyTitle: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.ink,
    fontSize: 26,
    textAlign: "center",
  },
  emptySub: {
    marginTop: 10,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 290,
  },
  emptyBtn: {
    marginTop: 24,
    borderWidth: 0,
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
  },
  emptyBtnText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
  entryRow: {
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  cardDate: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marea,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  moodLabel: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.lunaDark,
    fontSize: 15,
  },
  cardText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.ink,
    fontSize: 15.5,
    lineHeight: 24,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 12,
  },
  tagText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaDark,
    fontSize: 12,
  },
  deleteRow: {
    marginTop: 12,
    alignSelf: "flex-end",
  },
  deleteText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 11.5,
  },
});
