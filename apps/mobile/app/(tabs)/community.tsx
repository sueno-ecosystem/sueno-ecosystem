import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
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
  episode_number: number | null;
  duration_seconds: number | null;
}

export default function CommunityScreen() {
  const { isEn } = useLocale();
  const router = useRouter();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [filter, setFilter] = useState<"all" | "article" | "episode">("all");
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
      const { data } = await supabase
        .from("posts")
        .select(
          "id, slug, type, title, title_es, excerpt, excerpt_es, cover_key, episode_number, duration_seconds"
        )
        .eq("status", "published")
        .order("pinned_this_week", { ascending: false })
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(30);
      setPosts(data ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible =
    filter === "all" ? posts : posts.filter((p) => p.type === filter);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.kicker}>
          {isEn ? "DIARIO DE LAS 4AM" : "DIARIO DE LAS 4AM"}
        </Text>
        <Text style={styles.title}>{isEn ? "Community" : "Comunidad"}</Text>
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { key: "all", es: "Todo", en: "All" },
            { key: "episode", es: "Podcast", en: "Podcast" },
            { key: "article", es: "Lecturas", en: "Articles" },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              style={[styles.filterBtn, active && styles.filterBtnActive]}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {isEn ? tab.en : tab.es}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.list}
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
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={GaleneColors.lunaSoft} />
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>
              {isEn
                ? "New stories are on the way."
                : "Nuevas historias están en camino."}
            </Text>
            <Text style={styles.emptySub}>
              {isEn
                ? "Pull down to refresh once episodes or articles are published."
                : "Desliza hacia abajo para actualizar cuando se publiquen episodios o lecturas."}
            </Text>
          </View>
        ) : (
          visible.map((post) => {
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

            return (
              <Pressable
                key={post.id}
                onPress={() =>
                  router.push({
                    pathname: "/post/[slug]",
                    params: { slug: post.slug },
                  })
                }
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              >
                {coverUrl && (
                  <Image
                    source={{ uri: coverUrl }}
                    style={styles.cover}
                    resizeMode="cover"
                  />
                )}
                <Text style={styles.badge}>
                  {post.type === "episode"
                    ? post.episode_number
                      ? isEn
                        ? `PODCAST · EPISODE ${post.episode_number}`
                        : `PODCAST · EPISODIO ${post.episode_number}`
                      : "PODCAST"
                    : isEn
                      ? "ARTICLE"
                      : "LECTURA"}
                  {mins ? ` · ${mins} MIN` : ""}
                </Text>
                <Text style={styles.cardTitle}>{title}</Text>
                {excerpt ? (
                  <Text style={styles.cardExcerpt} numberOfLines={2}>
                    {excerpt}
                  </Text>
                ) : null}
              </Pressable>
            );
          })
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
  header: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 14,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 9.5,
    letterSpacing: 2.2,
    marginBottom: 4,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.ink,
    fontSize: 34,
    lineHeight: 37,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 24,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    backgroundColor: GaleneColors.marfilCard,
  },
  filterBtnActive: {
    borderColor: GaleneColors.noche,
    backgroundColor: GaleneColors.noche,
  },
  filterText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 12,
  },
  filterTextActive: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
  },
  scroll: {
    flex: 1,
  },
  list: {
    paddingHorizontal: 24,
    paddingBottom: 44,
  },
  center: {
    paddingVertical: 56,
    alignItems: "center",
  },
  emptyWrap: {
    paddingVertical: 56,
    alignItems: "center",
  },
  emptyTitle: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.ink,
    fontSize: 25,
    textAlign: "center",
  },
  emptySub: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 290,
  },
  item: {
    paddingVertical: 22,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  pressed: {
    opacity: 0.72,
  },
  cover: {
    width: "100%",
    height: 190,
    borderRadius: 16,
    marginBottom: 14,
    backgroundColor: GaleneColors.marfilSoft,
  },
  badge: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 6,
  },
  cardTitle: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 24,
    lineHeight: 29,
  },
  cardExcerpt: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
    lineHeight: 21,
  },
});
