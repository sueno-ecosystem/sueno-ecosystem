import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BreathingModal } from "@/components/BreathingModal";
import { GaleneRingMark } from "@/components/GaleneRingMark";
import { JournalComposerModal } from "@/components/JournalComposerModal";
import { GaleneColors } from "@/constants/theme";
import { TRIGGER_TAG_LABELS, useLocale } from "@/lib/i18n";
import {
  addJournalEntry,
  loadJournalEntries,
  type JournalEntry,
} from "@/lib/journal";

function formatEntryTime(iso: string, isEn: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(isEn ? "en-US" : "es-CO", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function FourAmScreen() {
  const { isEn } = useLocale();
  const router = useRouter();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);

  const refresh = useCallback(() => {
    loadJournalEntries().then(setEntries).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const recentEntries = entries.slice(0, 3);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandHeader}>
          <Text style={styles.wordmark}>G A L E N E</Text>
          <Text style={styles.subBrand}>
            {isEn ? "THE 4AM JOURNAL" : "DIARIO DE LAS 4AM"}
          </Text>
        </View>

        <View style={styles.heroCard}>
          <GaleneRingMark width={164} />

          <Text style={styles.headline}>
            {isEn ? "You are awake. That is okay." : "Estás despierta. Está bien."}
          </Text>
          <Text style={styles.subhead}>
            {isEn
              ? "Waking up is not taking years off your life. Take a slow breath."
              : "Despertarte no te está quitando años. Vuelve a la calma, despacio."}
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => setComposerOpen(true)}
              style={({ pressed }) => [
                styles.primaryAction,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryActionTitle}>
                {isEn ? "Write what I am carrying" : "Escribir lo que cargo"}
              </Text>
              <Text style={styles.primaryActionSub}>
                {isEn
                  ? "Stays private on your phone"
                  : "Se queda privado en tu teléfono"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setBreathingOpen(true)}
              style={({ pressed }) => [
                styles.secondaryAction,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryActionTitle}>
                {isEn ? "Breathe for a minute" : "Respirar un minuto"}
              </Text>
              <Text style={styles.secondaryActionSub}>
                {isEn ? "4 · 4 · 6 calm cadence" : "Ritmo lento 4 · 4 · 6"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/(tabs)/community")}
              style={({ pressed }) => [
                styles.secondaryAction,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryActionTitle}>
                {isEn ? "Listen to something calm" : "Escuchar algo en calma"}
              </Text>
              <Text style={styles.secondaryActionSub}>
                {isEn ? "Episodes & community notes" : "Episodios y comunidad"}
              </Text>
            </Pressable>
          </View>
        </View>

        {recentEntries.length > 0 && (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={styles.sectionKicker}>
                {isEn ? "RECENT NIGHTS (ON THIS DEVICE)" : "NOCHES RECIENTES (SOLO AQUÍ)"}
              </Text>
              <Pressable onPress={() => router.push("/(tabs)/journal")}>
                <Text style={styles.seeAll}>
                  {isEn ? "See all" : "Ver todo"}
                </Text>
              </Pressable>
            </View>

            {recentEntries.map((entry) => (
              <View key={entry.id} style={styles.entryCard}>
                <Text style={styles.entryDate}>
                  {formatEntryTime(entry.createdAt, isEn)}
                </Text>
                <Text style={styles.entryText} numberOfLines={3}>
                  {entry.text}
                </Text>
                {entry.tags.length > 0 && (
                  <View style={styles.tagRow}>
                    {entry.tags.slice(0, 3).map((slug) => (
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
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footerNote}>
          {isEn
            ? "Galene accompanies, never diagnoses."
            : "Galene acompaña, no diagnostica."}
        </Text>
      </ScrollView>

      <JournalComposerModal
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSave={async (input) => {
          const updated = await addJournalEntry(input);
          setEntries(updated);
        }}
      />

      <BreathingModal
        visible={breathingOpen}
        onClose={() => setBreathingOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.nocheDeep,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 42,
  },
  brandHeader: {
    alignItems: "center",
    marginBottom: 20,
  },
  wordmark: {
    color: GaleneColors.marfil,
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 3.4,
  },
  subBrand: {
    marginTop: 6,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 2.2,
  },
  heroCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    paddingVertical: 30,
    paddingHorizontal: 22,
    alignItems: "center",
  },
  headline: {
    marginTop: 22,
    color: GaleneColors.marfil,
    fontSize: 27,
    fontWeight: "400",
    textAlign: "center",
    lineHeight: 33,
  },
  subhead: {
    marginTop: 10,
    color: GaleneColors.bruma,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 300,
  },
  actions: {
    width: "100%",
    gap: 10,
    marginTop: 26,
  },
  primaryAction: {
    backgroundColor: GaleneColors.marfil,
    borderRadius: 18,
    paddingVertical: 15,
    paddingHorizontal: 18,
  },
  primaryActionTitle: {
    color: GaleneColors.nocheDeep,
    fontSize: 15,
    fontWeight: "600",
  },
  primaryActionSub: {
    marginTop: 3,
    color: "#4B5568",
    fontSize: 12,
  },
  secondaryAction: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GaleneColors.borderStrong,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  secondaryActionTitle: {
    color: GaleneColors.marfil,
    fontSize: 15,
    fontWeight: "500",
  },
  secondaryActionSub: {
    marginTop: 3,
    color: GaleneColors.brumaMuted,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.78,
  },
  recentSection: {
    marginTop: 28,
    gap: 10,
  },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  sectionKicker: {
    color: GaleneColors.lunaSoft,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.6,
  },
  seeAll: {
    color: GaleneColors.bruma,
    fontSize: 12,
  },
  entryCard: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 16,
  },
  entryDate: {
    color: GaleneColors.brumaMuted,
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  entryText: {
    color: GaleneColors.marfil,
    fontSize: 14,
    lineHeight: 21,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  tagPill: {
    backgroundColor: GaleneColors.lunaGlow,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    color: GaleneColors.lunaSoft,
    fontSize: 11,
  },
  footerNote: {
    marginTop: 30,
    textAlign: "center",
    color: GaleneColors.brumaMuted,
    fontSize: 12,
    letterSpacing: 0.4,
  },
});
