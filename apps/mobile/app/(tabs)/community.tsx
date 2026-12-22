import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { FilterDropdown } from "@/components/FilterDropdown";
import { MemberTopBar } from "@/components/MemberTopBar";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";
import { getSupabase, mediaPublicUrl } from "@/lib/supabase";

interface PostItem {
  id: string;
  slug: string;
  type: string;
  title: string;
  title_es: string | null;
  excerpt: string | null;
  excerpt_es: string | null;
  cover_key: string | null;
  pillar: string | null;
  episode_number: number | null;
  duration_seconds: number | null;
}

interface PillarRow {
  slug: string;
  title: string;
  title_es: string | null;
  description: string | null;
  description_es: string | null;
}

export default function CommunityScreen() {
  const { isEn } = useLocale();
  const router = useRouter();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [pillars, setPillars] = useState<PillarRow[]>([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [pillarFilter, setPillarFilter] = useState("all");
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
      const [rpcRes, { data: pillarRows }] = await Promise.all([
        supabase.rpc("list_post_teasers", { p_limit: 50 }),
        supabase
          .from("pillars")
          .select("slug, title, title_es, description, description_es")
          .order("sort", { ascending: true }),
      ]);

      let resolvedPosts: PostItem[] = [];
      if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data.length > 0) {
        resolvedPosts = rpcRes.data as unknown as PostItem[];
      } else {
        const { data: postRows } = await supabase
          .from("posts")
          .select(
            "id, slug, type, title, title_es, excerpt, excerpt_es, cover_key, pillar, episode_number, duration_seconds"
          )
          .eq("status", "published")
          .order("pinned_this_week", { ascending: false })
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(50);
        resolvedPosts = (postRows ?? []) as PostItem[];
      }

      setPosts(resolvedPosts);
      setPillars(pillarRows ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      if (pillarFilter !== "all" && p.pillar !== pillarFilter) return false;
      return true;
    });
  }, [posts, typeFilter, pillarFilter]);

  const pillarOptions = useMemo(
    () => [
      { value: "all", label: isEn ? "All topics" : "Todos" },
      ...pillars.map((p) => ({
        value: p.slug,
        label: isEn ? p.title || p.title_es || p.title : p.title_es || p.title,
      })),
    ],
    [pillars, isEn]
  );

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
              load();
            }}
            tintColor={GaleneColors.lunaDark}
          />
        }
      >
        <View style={styles.heroHead}>
          <Text style={styles.heroKicker}>
            {isEn ? "AUDIO & VIDEO" : "AUDIO Y VIDEO"}
          </Text>
          <Text style={styles.title}>{isEn ? "Community" : "Comunidad"}</Text>
          <Text style={styles.lead}>
            {isEn
              ? "Podcast episodes, short videos, and calm essays."
              : "Episodios del podcast, videos breves y escritos en calma."}
          </Text>
        </View>

        {/* Exact match to web ComunidadFeedClient FilterDropdown row */}
        <View style={styles.ddRow}>
          <FilterDropdown
            title={isEn ? "Type" : "Tipo"}
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: "all", label: isEn ? "All" : "Todo" },
              { value: "episode", label: "Podcast" },
              { value: "article", label: isEn ? "Articles" : "Escritos" },
              { value: "video", label: "Videos" },
            ]}
          />
          <FilterDropdown
            title={isEn ? "Topic" : "Tema"}
            value={pillarFilter}
            onChange={setPillarFilter}
            options={pillarOptions}
          />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={GaleneColors.lunaDark} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {isEn
                ? "No stories match this filter yet."
                : "Todavía no hay publicaciones con este filtro."}
            </Text>
          </View>
        ) : (
          <View style={styles.cards}>
            {filtered.map((post) => {
              const title = isEn
                ? post.title
                : post.title_es?.trim() || post.title;
              const excerpt = isEn
                ? post.excerpt
                : post.excerpt_es?.trim() || post.excerpt;
              const coverUrl = mediaPublicUrl(post.cover_key);
              const mins =
                post.duration_seconds && post.duration_seconds > 0
                  ? Math.max(1, Math.round(post.duration_seconds / 60))
                  : null;
              const isEpisode = post.type === "episode";

              return (
                <Pressable
                  key={post.id}
                  onPress={() =>
                    router.push({
                      pathname: "/post/[slug]",
                      params: { slug: post.slug },
                    })
                  }
                  style={({ pressed }) => [
                    isEpisode ? styles.cardNight : styles.cardDay,
                    pressed && styles.pressed,
                  ]}
                >
                  {!isEpisode && (
                    <View style={styles.thumb}>
                      {coverUrl ? (
                        <Image
                          source={{ uri: coverUrl }}
                          style={styles.cover}
                          resizeMode="cover"
                        />
                      ) : null}
                      <Text style={styles.thumbLabel}>
                        {isEn ? "WRITTEN BY GALENE" : "ESCRITO POR GALENE"}
                      </Text>
                    </View>
                  )}

                  <View style={styles.cardBody}>
                    <Text
                      style={isEpisode ? styles.badgeNight : styles.badgeDay}
                    >
                      {isEpisode
                        ? post.episode_number
                          ? isEn
                            ? `PODCAST · EPISODE ${post.episode_number}`
                            : `PODCAST · EPISODIO ${post.episode_number}`
                          : "PODCAST"
                        : post.pillar
                          ? post.pillar.toUpperCase()
                          : isEn
                            ? "ESSAY"
                            : "ESCRITO"}
                      {mins ? ` · ${mins} MIN` : ""}
                    </Text>

                    <Text
                      style={
                        isEpisode ? styles.cardTitleNight : styles.cardTitleDay
                      }
                    >
                      {title}
                    </Text>

                    {excerpt ? (
                      <Text
                        style={
                          isEpisode
                            ? styles.cardExcerptNight
                            : styles.cardExcerptDay
                        }
                        numberOfLines={2}
                      >
                        {excerpt}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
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
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 26,
    paddingBottom: 116,
  },
  heroHead: {
    alignItems: "center",
    paddingHorizontal: 8,
  },
  heroKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 2.2,
    textAlign: "center",
    marginBottom: 6,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.ink,
    fontSize: 40,
    lineHeight: 42,
    textAlign: "center",
  },
  lead: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 290,
  },
  ddRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 20,
    marginBottom: 22,
  },
  center: {
    paddingVertical: 56,
    alignItems: "center",
  },
  emptyCard: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 28,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 14,
  },
  cards: {
    gap: 16,
  },
  cardDay: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    overflow: "hidden",
  },
  cardNight: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 24,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.78,
  },
  thumb: {
    height: 180,
    backgroundColor: GaleneColors.noche,
    position: "relative",
  },
  cover: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
  },
  thumbLabel: {
    position: "absolute",
    left: 16,
    top: 14,
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.bruma,
    fontSize: 9.5,
    letterSpacing: 2,
  },
  cardBody: {
    padding: 20,
  },
  badgeDay: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 8,
  },
  badgeNight: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 8,
  },
  cardTitleDay: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 25,
    lineHeight: 30,
  },
  cardTitleNight: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 25,
    lineHeight: 30,
  },
  cardExcerptDay: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 14,
    lineHeight: 21,
  },
  cardExcerptNight: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
    lineHeight: 21,
  },
});
