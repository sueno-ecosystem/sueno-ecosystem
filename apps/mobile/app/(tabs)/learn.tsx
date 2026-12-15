import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase";

interface PillarRow {
  slug: string;
  title: string;
  title_es: string | null;
  description: string | null;
  description_es: string | null;
}

interface SeriesRow {
  id: string;
  title: string;
  title_es: string | null;
  description: string | null;
  description_es: string | null;
  pillar: string;
}

export default function LearnScreen() {
  const { isEn } = useLocale();
  const [pillars, setPillars] = useState<PillarRow[]>([]);
  const [series, setSeries] = useState<SeriesRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [{ data: pillarRows }, { data: seriesRows }] = await Promise.all([
        supabase
          .from("pillars")
          .select("slug, title, title_es, description, description_es")
          .order("sort", { ascending: true }),
        supabase
          .from("series")
          .select("id, title, title_es, description, description_es, pillar")
          .eq("status", "published")
          .order("position", { ascending: true })
          .limit(30),
      ]);
      setPillars(pillarRows ?? []);
      setSeries(seriesRows ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.kicker}>
          {isEn ? "LIBRARY" : "BIBLIOTECA"}
        </Text>
        <Text style={styles.title}>{isEn ? "Learn" : "Aprende"}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={GaleneColors.lunaSoft}
          />
        }
      >
        {/* Hard Rule #8: educational notice */}
        <View style={styles.noticeRow}>
          <Text style={styles.noticeText}>
            {isEn
              ? "Educational content. Galene accompanies, never diagnoses. Speak with your doctor before changing any medication."
              : "Contenido educativo. Galene acompaña, no diagnostica. Habla con tu médica antes de cambiar cualquier medicamento."}
          </Text>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={GaleneColors.lunaSoft} />
          </View>
        ) : (
          <>
            {series.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionKicker}>
                  {isEn ? "GUIDED SERIES" : "SERIES PUBLICADAS"}
                </Text>
                {series.map((s) => (
                  <View key={s.id} style={styles.row}>
                    <Text style={styles.rowKicker}>
                      {s.pillar.toUpperCase()}
                    </Text>
                    <Text style={styles.rowTitle}>
                      {isEn ? s.title : s.title_es?.trim() || s.title}
                    </Text>
                    {(isEn ? s.description : s.description_es || s.description) ? (
                      <Text style={styles.rowBody}>
                        {isEn ? s.description : s.description_es || s.description}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionKicker}>
                {isEn ? "SIX PILLARS OF REST" : "PILARES DEL DESCANSO"}
              </Text>
              {pillars.map((p, idx) => (
                <View key={p.slug} style={styles.row}>
                  <Text style={styles.rowKicker}>
                    {String(idx + 1).padStart(2, "0")}
                  </Text>
                  <Text style={styles.rowTitle}>
                    {isEn ? p.title : p.title_es?.trim() || p.title}
                  </Text>
                  {(isEn ? p.description : p.description_es || p.description) ? (
                    <Text style={styles.rowBody}>
                      {isEn ? p.description : p.description_es || p.description}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.hairline,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2.2,
    marginBottom: 4,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 32,
    lineHeight: 35,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 48,
  },
  noticeRow: {
    borderLeftWidth: 1.5,
    borderLeftColor: GaleneColors.lunaBorder,
    paddingLeft: 14,
    paddingVertical: 4,
    marginBottom: 28,
  },
  noticeText: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.bruma,
    fontSize: 15.5,
    lineHeight: 22,
  },
  center: {
    paddingVertical: 48,
    alignItems: "center",
  },
  section: {
    marginBottom: 28,
  },
  sectionKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 2.2,
    marginBottom: 8,
  },
  row: {
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.hairline,
  },
  rowKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.brumaMuted,
    fontSize: 10,
    letterSpacing: 1.6,
    marginBottom: 4,
  },
  rowTitle: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 23,
    lineHeight: 28,
  },
  rowBody: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 13.5,
    lineHeight: 21,
  },
});
