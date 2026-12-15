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
import { GaleneColors } from "@/constants/theme";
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
        <Text style={styles.title}>{isEn ? "Learn" : "Aprende"}</Text>
        <Text style={styles.subtitle}>
          {isEn
            ? "Calm, evidence-based sleep guides"
            : "Guías tranquilas sobre el sueño y las etapas de la vida"}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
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
        {/* Hard Rule #8: Medications & health content is strictly educational */}
        <View style={styles.noticeCard}>
          <Text style={styles.noticeKicker}>
            {isEn ? "EDUCATIONAL CONTENT" : "CONTENIDO EDUCATIVO"}
          </Text>
          <Text style={styles.noticeText}>
            {isEn
              ? "Galene accompanies, never diagnoses. Speak with your doctor before changing any medication."
              : "Galene acompaña, no diagnostica. Habla con tu médica antes de cambiar cualquier medicamento."}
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
                  <View key={s.id} style={styles.card}>
                    <Text style={styles.cardKicker}>
                      {s.pillar.toUpperCase()}
                    </Text>
                    <Text style={styles.cardTitle}>
                      {isEn ? s.title : s.title_es?.trim() || s.title}
                    </Text>
                    {(isEn ? s.description : s.description_es || s.description) ? (
                      <Text style={styles.cardBody}>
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
              {pillars.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardBody}>
                    {isEn
                      ? "Guides will appear here as soon as your environment is connected to Supabase."
                      : "Las guías aparecerán aquí en cuanto conectes tu entorno a Supabase."}
                  </Text>
                </View>
              ) : (
                pillars.map((p) => (
                  <View key={p.slug} style={styles.card}>
                    <Text style={styles.cardTitle}>
                      {isEn ? p.title : p.title_es?.trim() || p.title}
                    </Text>
                    {(isEn ? p.description : p.description_es || p.description) ? (
                      <Text style={styles.cardBody}>
                        {isEn ? p.description : p.description_es || p.description}
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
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
    backgroundColor: GaleneColors.nocheDeep,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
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
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 36,
    gap: 16,
  },
  noticeCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 16,
  },
  noticeKicker: {
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.6,
    marginBottom: 6,
  },
  noticeText: {
    color: GaleneColors.bruma,
    fontSize: 13,
    lineHeight: 19,
  },
  center: {
    paddingVertical: 40,
    alignItems: "center",
  },
  section: {
    gap: 10,
  },
  sectionKicker: {
    color: GaleneColors.lunaSoft,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.6,
  },
  card: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 16,
  },
  cardKicker: {
    color: GaleneColors.brumaMuted,
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  cardTitle: {
    color: GaleneColors.marfil,
    fontSize: 17,
    fontWeight: "500",
  },
  cardBody: {
    marginTop: 6,
    color: GaleneColors.bruma,
    fontSize: 13,
    lineHeight: 20,
  },
});
