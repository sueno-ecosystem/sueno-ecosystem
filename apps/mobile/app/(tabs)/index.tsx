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
import { MemberTopBar } from "@/components/MemberTopBar";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { loadJournalEntries, type JournalEntry } from "@/lib/journal";
import { getSupabase } from "@/lib/supabase";

const WAVE_HEIGHTS = [
  24, 48, 36, 68, 92, 58, 44, 80, 96, 64, 46, 72, 38, 56, 84, 52, 32, 64, 88,
  54, 38, 62, 46, 74, 52, 36,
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

export default function InicioScreen() {
  const { isEn } = useLocale();
  const { user } = useAuth();
  const router = useRouter();

  const [pinnedPost, setPinnedPost] = useState<PostTeaser | null>(null);
  const [latestEpisode, setLatestEpisode] = useState<PostTeaser | null>(null);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadContent = useCallback(async () => {
    loadJournalEntries()
      .then((list) => setJournalEntries(list.slice(0, 3)))
      .catch(() => {});

    const supabase = getSupabase();
    if (!supabase) {
      setRefreshing(false);
      return;
    }
    try {
      const rpcRes = await supabase.rpc("list_post_teasers", { p_limit: 20 });
      let list: PostTeaser[] = [];

      if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data.length > 0) {
        list = rpcRes.data as unknown as PostTeaser[];
      } else {
        const { data } = await supabase
          .from("posts")
          .select(
            "id, slug, type, title, title_es, excerpt, excerpt_es, cover_key, pillar, pinned_this_week, episode_number, duration_seconds"
          )
          .eq("status", "published")
          .order("pinned_this_week", { ascending: false })
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(20);
        list = (data ?? []) as PostTeaser[];
      }

      const pinned =
        list.find((p) => p.pinned_this_week && p.type !== "episode") ??
        list.find((p) => p.type !== "episode") ??
        list[0] ??
        null;
      const episode =
        list.find((p) => p.type === "episode" || p.type === "video") ?? null;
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

  return (
    <SafeAreaView style={styles.safe}>
      <MemberTopBar />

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
        {/* Centered Editorial Greeting */}
        <View style={styles.heroHead}>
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
          <Text style={styles.heroLead}>
            {isEn
              ? "A quiet place to understand your nights without rush."
              : "Un lugar tranquilo para entender tus noches sin afán."}
          </Text>
        </View>

        {/* Full-Width Horizontal Top-Down Galene Ring Band */}
        <View style={styles.ringBandWrap}>
          <Image
            source={require("@/assets/images/galene-ring-top.webp")}
            style={styles.ringBandImg}
            resizeMode="cover"
          />
        </View>

        {/* Latest Published Drop Card (replaces Ritual de las 4am box) */}
        <View style={styles.bodyPad}>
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
              <View style={styles.dropTopRow}>
                <Text style={styles.nightKicker}>
                  {isEn ? "LATEST DROP · PODCAST" : "LO ÚLTIMO · PODCAST"}
                </Text>
                {latestEpisode.episode_number ? (
                  <Text style={styles.epLabel}>EP. {latestEpisode.episode_number}</Text>
                ) : null}
              </View>
              <Text style={styles.podcastTitle}>{episodeTitle}</Text>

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
                          height: Math.max(5, Math.round((h / 100) * 26)),
                          backgroundColor:
                            i < 10
                              ? GaleneColors.lunaSoft
                              : "rgba(246, 241, 233, 0.28)",
                        },
                      ]}
                    />
                  ))}
                </View>
              </View>
            </Pressable>
          ) : null}

          {/* Unified Esta semana mixed chronological feed */}
          <Text style={styles.sectionTitle}>
            {isEn ? "This week" : "Esta semana"}
          </Text>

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
              <View style={styles.essayBody}>
                <Text style={styles.cardKicker}>
                  {pinnedPost.type === "video"
                    ? "VIDEO"
                    : isEn
                      ? "ESSAY"
                      : "ESCRITO"}
                </Text>
                <Text style={styles.essayTitle}>{pinnedTitle}</Text>
                {pinnedExcerpt ? (
                  <Text style={styles.essayExcerpt} numberOfLines={2}>
                    {pinnedExcerpt}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ) : null}

          {journalEntries.map((entry) => (
            <Pressable
              key={entry.id}
              onPress={() => router.push("/(tabs)/journal")}
              style={({ pressed }) => [styles.essayCard, pressed && styles.pressed]}
            >
              <View style={styles.essayBody}>
                <Text style={styles.cardKicker}>
                  {isEn ? "4AM JOURNAL" : "DIARIO DE LAS 4AM"}
                </Text>
                <Text style={styles.journalPreview} numberOfLines={2}>
                  “{entry.text}”
                </Text>
              </View>
            </Pressable>
          ))}

          <Text style={styles.footerNote}>
            {isEn
              ? "Galene accompanies, never diagnoses."
              : "Galene acompaña, no diagnostica."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 22,
    paddingBottom: 116,
  },
  heroHead: {
    paddingHorizontal: 24,
    alignItems: "center",
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 2.2,
    textAlign: "center",
  },
  greeting: {
    marginTop: 6,
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.ink,
    fontSize: 38,
    lineHeight: 42,
    textAlign: "center",
  },
  heroLead: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 280,
  },
  ringBandWrap: {
    width: "100%",
    marginTop: 18,
    marginBottom: 22,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "106%",
    height: 46,
    alignSelf: "center",
  },
  bodyPad: {
    paddingHorizontal: 20,
  },
  dropTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  epLabel: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.bruma,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  cardKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 9.5,
    letterSpacing: 1.8,
    marginBottom: 4,
  },
  journalPreview: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.ink,
    fontSize: 20,
    lineHeight: 25,
  },
  nightKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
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
