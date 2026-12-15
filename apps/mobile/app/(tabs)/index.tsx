import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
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
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { addJournalEntry } from "@/lib/journal";
import { getSupabase, mediaPublicUrl } from "@/lib/supabase";

const WAVE_HEIGHTS = [
  30, 55, 40, 70, 90, 60, 45, 80, 100, 65, 50, 75, 40, 60, 85, 55, 35, 70, 95,
  60, 45, 30, 55, 75, 40, 65, 50, 35, 60, 45,
];

interface PostTeaser {
  id: string;
  slug: string;
  type: string;
  title: string;
  title_es: string | null;
  excerpt: string | null;
  excerpt_es: string | null;
  cover_key: string | null;
  pillar: string | null;
  pinned_this_week: boolean;
  episode_number: number | null;
  duration_seconds: number | null;
}

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export default function InicioScreen() {
  const { isEn, locale, setLocale } = useLocale();
  const { user } = useAuth();
  const router = useRouter();

  const [pinnedPost, setPinnedPost] = useState<PostTeaser | null>(null);
  const [latestEpisode, setLatestEpisode] = useState<PostTeaser | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);

  const loadContent = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setRefreshing(false);
      return;
    }
    try {
      const { data } = await supabase
        .from("posts")
        .select(
          "id, slug, type, title, title_es, excerpt, excerpt_es, cover_key, pillar, pinned_this_week, episode_number, duration_seconds"
        )
        .eq("status", "published")
        .order("pinned_this_week", { ascending: false })
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(12);

      const list = (data ?? []) as PostTeaser[];
      const pinned =
        list.find((p) => p.pinned_this_week && p.type !== "episode") ??
        list.find((p) => p.type !== "episode") ??
        null;
      const episode = list.find((p) => p.type === "episode") ?? null;
      setPinnedPost(pinned);
      setLatestEpisode(episode);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadContent();
    }, [loadContent])
  );

  const firstName =
    (user?.user_metadata?.first_name as string | undefined)?.trim() ||
    (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ||
    null;

  const pinnedCover = mediaPublicUrl(pinnedPost?.cover_key);
  const pinnedTitle = pinnedPost
    ? isEn
      ? pinnedPost.title || pinnedPost.title_es
      : pinnedPost.title_es || pinnedPost.title
    : null;
  const pinnedExcerpt = pinnedPost
    ? isEn
      ? pinnedPost.excerpt || pinnedPost.excerpt_es
      : pinnedPost.excerpt_es || pinnedPost.excerpt
    : null;

  const episodeTitle = latestEpisode
    ? isEn
      ? latestEpisode.title || latestEpisode.title_es
      : latestEpisode.title_es || latestEpisode.title
    : null;
  const episodeExcerpt = latestEpisode
    ? isEn
      ? latestEpisode.excerpt || latestEpisode.excerpt_es
      : latestEpisode.excerpt_es || latestEpisode.excerpt
    : null;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Exact match to web MemberHeader on mobile */}
      <View style={styles.header}>
        <Text style={styles.wordmark}>GALENE</Text>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setLocale(locale === "es" ? "en" : "es")}
            style={styles.localePill}
          >
            <Text style={styles.localeText}>
              {locale === "es" ? "ES" : "EN"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            style={styles.avatarCircle}
          >
            <Text style={styles.avatarLetter}>
              {(firstName?.[0] || user?.email?.[0] || "G").toUpperCase()}
            </Text>
          </Pressable>
        </View>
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
              loadContent();
            }}
            tintColor={GaleneColors.lunaDark}
          />
        }
      >
        {/* Greeting — exact match to web /inicio */}
        <Text style={styles.kicker}>
          {isEn ? "YOUR SPACE IN GALENE" : "TU ESPACIO EN GALENE"}
        </Text>
        <Text style={styles.greeting}>
          {isEn
            ? firstName
              ? `Good evening, ${firstName}.`
              : "Good evening."
            : firstName
              ? `Buenas noches, ${firstName}.`
              : "Buenas noches."}
        </Text>

        {/* Midnight Hero Card (ma-night rounded-[28px]) */}
        <View style={styles.nightCard}>
          <View style={styles.ringWrap}>
            <GaleneRingMark width={144} />
          </View>
          <Text style={styles.nightKicker}>
            {isEn ? "WELCOME TO GALENE" : "BIENVENIDA A GALENE"}
          </Text>
          <Text style={styles.nightTitle}>
            {isEn
              ? "A calm space to understand your nights."
              : "Un espacio tranquilo para entender tus noches."}
          </Text>
          <Text style={styles.nightCopy}>
            {isEn
              ? "Write what you carry in The 4am Journal, breathe for a minute, or explore the community."
              : "Escribe lo que cargas en el Diario de las 4am, respira un minuto o explora la comunidad."}
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => setComposerOpen(true)}
              style={({ pressed }) => [
                styles.btnNight,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={styles.btnNightText}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {isEn ? "4am Journal" : "Escribir en el diario"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setBreathingOpen(true)}
              style={({ pressed }) => [
                styles.btnSubtle,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={styles.btnSubtleText}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {isEn ? "Breathe 1 min" : "Respirar 1 min"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Esta semana — exact match to web /inicio */}
        <Text style={styles.sectionTitle}>
          {isEn ? "This week" : "Esta semana"}
        </Text>

        {/* Pinned Essay Card (ma-card) */}
        {pinnedPost ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/post/[slug]",
                params: { slug: pinnedPost.slug },
              })
            }
            style={({ pressed }) => [styles.essayCard, pressed && styles.pressed]}
          >
            <View style={styles.essayThumb}>
              {pinnedCover ? (
                <Image
                  source={{ uri: pinnedCover }}
                  style={styles.essayImage}
                  resizeMode="cover"
                />
              ) : null}
              <Text style={styles.essayThumbLabel}>
                {isEn ? "WRITTEN BY GALENE" : "ESCRITO POR GALENE"}
              </Text>
            </View>
            <View style={styles.essayBody}>
              {pinnedPost.pillar ? (
                <View style={styles.pillarPill}>
                  <Text style={styles.pillarText}>{pinnedPost.pillar}</Text>
                </View>
              ) : null}
              <Text style={styles.essayTitle}>{pinnedTitle}</Text>
              {pinnedExcerpt ? (
                <Text style={styles.essayExcerpt} numberOfLines={3}>
                  {pinnedExcerpt}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {isEn
                ? "This week's essay is coming soon."
                : "Próximamente el escrito de esta semana."}
            </Text>
          </View>
        )}

        {/* Latest Podcast Episode Card (ma-card-night with waveform) */}
        {latestEpisode ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/post/[slug]",
                params: { slug: latestEpisode.slug },
              })
            }
            style={({ pressed }) => [
              styles.podcastCard,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.nightKicker}>
              {isEn ? "NEW EPISODE · PODCAST" : "NUEVO EPISODIO · PODCAST"}
            </Text>
            <Text style={styles.podcastTitle}>
              {latestEpisode.episode_number
                ? `Ep. ${latestEpisode.episode_number} · `
                : ""}
              {episodeTitle}
            </Text>
            {episodeExcerpt ? (
              <Text style={styles.podcastExcerpt} numberOfLines={3}>
                {episodeExcerpt}
              </Text>
            ) : null}

            <View style={styles.waveRow}>
              <View style={styles.playCircle}>
                <Text style={styles.playTriangle}>▶</Text>
              </View>
              <View style={styles.waveBars}>
                {WAVE_HEIGHTS.map((h, i) => (
                  <View
                    key={i}
                    style={[
                      styles.waveBar,
                      {
                        height: Math.max(6, Math.round((h / 100) * 32)),
                        backgroundColor:
                          i < 12
                            ? GaleneColors.luna
                            : "rgba(246, 241, 233, 0.32)",
                      },
                    ]}
                  />
                ))}
              </View>
            </View>

            {latestEpisode.duration_seconds ? (
              <Text style={styles.durationText}>
                {formatDuration(latestEpisode.duration_seconds)}
              </Text>
            ) : null}
          </Pressable>
        ) : null}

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
          await addJournalEntry(input);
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
    backgroundColor: GaleneColors.marfil,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: GaleneColors.marfil,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  wordmark: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 19,
    letterSpacing: 6.5,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  localePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    backgroundColor: GaleneColors.marfilCard,
  },
  localeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 11,
    letterSpacing: 1,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 15,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 116,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marea,
    fontSize: 10.5,
    letterSpacing: 2.2,
  },
  greeting: {
    marginTop: 6,
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.ink,
    fontSize: 40,
    lineHeight: 43,
  },
  nightCard: {
    marginTop: 22,
    backgroundColor: GaleneColors.noche,
    borderRadius: 28,
    padding: 24,
  },
  ringWrap: {
    alignItems: "center",
    marginBottom: 18,
  },
  nightKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.bruma,
    fontSize: 10,
    letterSpacing: 2.2,
  },
  nightTitle: {
    marginTop: 8,
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 28,
    lineHeight: 33,
  },
  nightCopy: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
    lineHeight: 21,
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  btnNight: {
    flex: 1.25,
    borderWidth: 1.25,
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.nocheDeep,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  btnNightText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 12.5,
  },
  btnSubtle: {
    flex: 1,
    borderWidth: 1,
    borderColor: GaleneColors.hairlineStrong,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  btnSubtleText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 12.5,
  },
  sectionTitle: {
    marginTop: 36,
    marginBottom: 14,
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 30,
  },
  essayCard: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    overflow: "hidden",
    marginBottom: 16,
  },
  essayThumb: {
    height: 190,
    backgroundColor: GaleneColors.noche,
    position: "relative",
    justifyContent: "flex-start",
  },
  essayImage: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
  },
  essayThumbLabel: {
    position: "absolute",
    left: 16,
    top: 14,
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.bruma,
    fontSize: 9.5,
    letterSpacing: 2,
  },
  essayBody: {
    padding: 20,
  },
  pillarPill: {
    alignSelf: "flex-start",
    backgroundColor: GaleneColors.marfilSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  pillarText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marea,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  essayTitle: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 26,
    lineHeight: 30,
  },
  essayExcerpt: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 14,
    lineHeight: 21,
  },
  emptyCard: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
  },
  emptyText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 14,
  },
  podcastCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 24,
    padding: 22,
  },
  podcastTitle: {
    marginTop: 10,
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 25,
    lineHeight: 30,
  },
  podcastExcerpt: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
    lineHeight: 21,
  },
  waveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 20,
  },
  playCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: GaleneColors.luna,
    alignItems: "center",
    justifyContent: "center",
  },
  playTriangle: {
    color: GaleneColors.marfil,
    fontSize: 13,
    marginLeft: 2,
  },
  waveBars: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 36,
  },
  waveBar: {
    flex: 1,
    borderRadius: 2,
  },
  durationText: {
    marginTop: 10,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.brumaMuted,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.78,
  },
  footerNote: {
    marginTop: 32,
    textAlign: "center",
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.marea,
    fontSize: 15,
  },
});
