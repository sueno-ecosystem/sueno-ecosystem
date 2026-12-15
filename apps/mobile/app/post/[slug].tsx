import type { Json } from "@galene/shared";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";
import { getSupabase, mediaPublicUrl } from "@/lib/supabase";

interface PostDetail {
  id: string;
  slug: string;
  type: string;
  title: string;
  title_es: string | null;
  excerpt: string | null;
  excerpt_es: string | null;
  cover_key: string | null;
  body: Json;
  body_es: Json | null;
  episode_number: number | null;
}

function renderBlocks(raw: Json | null): React.ReactNode {
  if (!Array.isArray(raw)) return null;

  return raw.map((block, idx) => {
    if (!block || typeof block !== "object" || Array.isArray(block)) return null;
    const b = block as Record<string, unknown>;
    const type = typeof b.type === "string" ? b.type : "";

    if (type === "paragraph" && typeof b.text === "string") {
      return (
        <Text key={idx} style={styles.paragraph}>
          {b.text}
        </Text>
      );
    }
    if (type === "heading" && typeof b.text === "string") {
      return (
        <Text key={idx} style={styles.heading}>
          {b.text}
        </Text>
      );
    }
    if (type === "quote" && typeof b.text === "string") {
      return (
        <View key={idx} style={styles.quoteBox}>
          <Text style={styles.quoteText}>“{b.text}”</Text>
        </View>
      );
    }
    if (type === "list" && Array.isArray(b.items)) {
      return (
        <View key={idx} style={styles.listBox}>
          {b.items.map((item, i) =>
            typeof item === "string" ? (
              <Text key={i} style={styles.listItem}>
                · {item}
              </Text>
            ) : null
          )}
        </View>
      );
    }
    if (type === "image" && typeof b.key === "string") {
      const uri = mediaPublicUrl(b.key);
      if (!uri) return null;
      return (
        <View key={idx} style={styles.imageWrap}>
          <Image source={{ uri }} style={styles.inlineImage} resizeMode="cover" />
          {typeof b.caption === "string" && b.caption ? (
            <Text style={styles.caption}>{b.caption}</Text>
          ) : null}
        </View>
      );
    }
    return null;
  });
}

export default function PostDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { isEn } = useLocale();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !slug) {
      setLoading(false);
      return;
    }

    supabase
      .from("posts")
      .select(
        "id, slug, type, title, title_es, excerpt, excerpt_es, cover_key, body, body_es, episode_number"
      )
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle()
      .then(({ data }) => {
        setPost(data ?? null);
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={GaleneColors.lunaSoft} />
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.notFound}>
          {isEn ? "This story is not available." : "Esta publicación no está disponible."}
        </Text>
      </SafeAreaView>
    );
  }

  const title = isEn ? post.title : post.title_es?.trim() || post.title;
  const excerpt = isEn ? post.excerpt : post.excerpt_es?.trim() || post.excerpt;
  const blocks = isEn ? post.body : post.body_es ?? post.body;
  const coverUrl = mediaPublicUrl(post.cover_key);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {coverUrl && (
          <Image
            source={{ uri: coverUrl }}
            style={styles.cover}
            resizeMode="cover"
          />
        )}

        <Text style={styles.kicker}>
          {post.type === "episode"
            ? post.episode_number
              ? isEn
                ? `PODCAST · EPISODE ${post.episode_number}`
                : `PODCAST · EPISODIO ${post.episode_number}`
              : "PODCAST"
            : isEn
              ? "COMMUNITY"
              : "COMUNIDAD"}
        </Text>

        <Text style={styles.title}>{title}</Text>
        {excerpt ? <Text style={styles.excerpt}>{excerpt}</Text> : null}

        <View style={styles.divider} />

        <View style={styles.body}>{renderBlocks(blocks)}</View>

        <Text style={styles.disclaimer}>
          {isEn
            ? "Educational content. Galene accompanies, never diagnoses."
            : "Contenido educativo. Galene acompaña, no diagnostica."}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
  },
  center: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  notFound: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.bruma,
    fontSize: 20,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 56,
  },
  cover: {
    width: "100%",
    height: 220,
    borderRadius: 18,
    marginBottom: 20,
    backgroundColor: GaleneColors.nocheDeep,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 2,
  },
  title: {
    marginTop: 8,
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 34,
    lineHeight: 39,
  },
  excerpt: {
    marginTop: 12,
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.bruma,
    fontSize: 19,
    lineHeight: 26,
  },
  divider: {
    height: 1,
    backgroundColor: GaleneColors.hairline,
    marginVertical: 24,
  },
  body: {
    gap: 16,
  },
  paragraph: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 15.5,
    lineHeight: 26,
  },
  heading: {
    marginTop: 10,
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 25,
    lineHeight: 31,
  },
  quoteBox: {
    borderLeftWidth: 1.5,
    borderLeftColor: GaleneColors.luna,
    paddingLeft: 16,
    paddingVertical: 4,
  },
  quoteText: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.lunaSoft,
    fontSize: 21,
    lineHeight: 28,
  },
  listBox: {
    gap: 8,
  },
  listItem: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 15,
    lineHeight: 24,
  },
  imageWrap: {
    marginVertical: 6,
  },
  inlineImage: {
    width: "100%",
    height: 210,
    borderRadius: 16,
    backgroundColor: GaleneColors.nocheDeep,
  },
  caption: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.brumaMuted,
    fontSize: 12,
  },
  disclaimer: {
    marginTop: 36,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.hairline,
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.brumaMuted,
    fontSize: 14,
    textAlign: "center",
  },
});
