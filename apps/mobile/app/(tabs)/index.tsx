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
import { GaleneColors, GaleneFonts } from "@/constants/theme";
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
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Night Half — Noche #1F2340 */}
        <View style={styles.nightBand}>
          <View style={styles.topBar}>
            <Text style={styles.wordmark}>GALENE</Text>
            <Text style={styles.kickerPill}>
              {isEn ? "THE 4AM JOURNAL" : "DIARIO DE LAS 4AM"}
            </Text>
          </View>

          <View style={styles.hero}>
            <GaleneRingMark width={164} />

            <Text style={styles.headline}>
              {isEn
                ? "You are awake. That is okay."
                : "Estás despierta. Está bien."}
            </Text>
            <Text style={styles.subhead}>
              {isEn
                ? "Waking up is not taking years off your life. Return to calm, slowly."
                : "Despertarte no te está quitando años. Vuelve a la calma, despacio."}
            </Text>

            <Pressable
              onPress={() => setComposerOpen(true)}
              style={({ pressed }) => [
                styles.primaryPill,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryPillText}>
                {isEn ? "Write what I am carrying" : "Escribir lo que cargo"}
              </Text>
            </Pressable>
            <Text style={styles.privateNote}>
              {isEn
                ? "Private · stays only on your phone"
                : "Privado · se queda solo en tu teléfono"}
            </Text>
          </View>
        </View>

        {/* Bottom Dawn Sheet — Full-bleed warm Marfil #F6F1E9 */}
        <View style={styles.dawnSheet}>
          <Text style={styles.sheetKicker}>
            {isEn ? "FOR WHEN YOU WAKE UP" : "PARA CUANDO TE DESPIERTAS"}
          </Text>

          <Pressable
            onPress={() => setBreathingOpen(true)}
            style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
          >
            <View style={styles.actionCopy}>
              <Text style={styles.actionKicker}>
                {isEn ? "ONE MINUTE" : "UN MINUTO"}
              </Text>
              <Text style={styles.actionTitle}>
                {isEn ? "Breathe for a minute" : "Respirar un minuto"}
              </Text>
              <Text style={styles.actionSub}>
                {isEn ? "Calm 4 · 4 · 6 cadence" : "Ritmo suave 4 · 4 · 6"}
              </Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>

          <View style={styles.rowDivider} />

          <Pressable
            onPress={() => router.push("/(tabs)/community")}
            style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
          >
            <View style={styles.actionCopy}>
              <Text style={styles.actionKicker}>
                {isEn ? "COMPANY" : "COMPAÑÍA"}
              </Text>
              <Text style={styles.actionTitle}>
                {isEn ? "Listen to something calm" : "Escuchar algo en calma"}
              </Text>
              <Text style={styles.actionSub}>
                {isEn
                  ? "Podcast episodes & quiet reads"
                  : "Episodios y lecturas en calma"}
              </Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>

          {recentEntries.length > 0 && (
            <View style={styles.recentSection}>
              <View style={styles.recentHeader}>
                <Text style={styles.sheetKicker}>
                  {isEn ? "RECENT NIGHTS" : "NOCHES RECIENTES"}
                </Text>
                <Pressable onPress={() => router.push("/(tabs)/journal")}>
                  <Text style={styles.seeAll}>
                    {isEn ? "See all →" : "Ver todo →"}
                  </Text>
                </Pressable>
              </View>

              {recentEntries.map((entry) => (
                <View key={entry.id} style={styles.entryItem}>
                  <Text style={styles.entryDate}>
                    {formatEntryTime(entry.createdAt, isEn)}
                  </Text>
                  <Text style={styles.entryText} numberOfLines={3}>
                    {entry.text}
                  </Text>
                  {entry.tags.length > 0 && (
                    <View style={styles.tagRow}>
                      {entry.tags.slice(0, 3).map((slug) => (
                        <Text key={slug} style={styles.tagInline}>
                          ·{" "}
                          {isEn
                            ? TRIGGER_TAG_LABELS[slug].en
                            : TRIGGER_TAG_LABELS[slug].es}
                        </Text>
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
        </View>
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
    backgroundColor: GaleneColors.noche,
  },
  scroll: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: GaleneColors.noche,
  },
  nightBand: {
    backgroundColor: GaleneColors.noche,
    paddingBottom: 38,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.hairline,
  },
  wordmark: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 18,
    letterSpacing: 6,
  },
  kickerPill: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2,
  },
  hero: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  headline: {
    marginTop: 24,
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 36,
    lineHeight: 41,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  subhead: {
    marginTop: 10,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 300,
  },
  primaryPill: {
    marginTop: 26,
    borderWidth: 1.25,
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.nocheDeep,
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 999,
  },
  primaryPillText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 14,
    letterSpacing: 0.3,
  },
  privateNote: {
    marginTop: 10,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.brumaMuted,
    fontSize: 11.5,
  },
  dawnSheet: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 44,
  },
  sheetKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 2.2,
    marginBottom: 8,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  rowDivider: {
    height: 1,
    backgroundColor: GaleneColors.marfilLine,
  },
  actionCopy: {
    flex: 1,
    paddingRight: 16,
  },
  actionKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marea,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 4,
  },
  actionTitle: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 24,
    lineHeight: 29,
  },
  actionSub: {
    marginTop: 3,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13,
  },
  arrow: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaDark,
    fontSize: 18,
  },
  pressed: {
    opacity: 0.72,
  },
  recentSection: {
    marginTop: 24,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.marfilLine,
    gap: 16,
  },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  seeAll: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 12,
  },
  entryItem: {
    borderLeftWidth: 1.5,
    borderLeftColor: GaleneColors.luna,
    paddingLeft: 14,
    paddingVertical: 2,
  },
  entryDate: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marea,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  entryText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.ink,
    fontSize: 14.5,
    lineHeight: 22,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  tagInline: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaDark,
    fontSize: 11.5,
  },
  footerNote: {
    marginTop: 32,
    textAlign: "center",
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.marea,
    fontSize: 15,
  },
});
