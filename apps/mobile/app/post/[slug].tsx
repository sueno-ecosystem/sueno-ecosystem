import type { Json } from "@galene/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { getSupabase, mediaPublicUrl } from "@/lib/supabase";

interface TranscriptWord {
  word: string;
  startMs: number;
  endMs: number;
}

interface TranscriptCue {
  startMs: number;
  endMs: number;
  text: string;
  text_en?: string;
  words?: TranscriptWord[];
}

interface PostDetail {
  id: string;
  slug: string;
  type: string;
  title: string;
  title_es: string | null;
  excerpt: string | null;
  excerpt_es: string | null;
  cover_key: string | null;
  pillar: string | null;
  body: Json;
  body_es: Json | null;
  episode_number: number | null;
  duration_seconds: number | null;
  video_id: string | null;
  transcript_cues?: unknown;
}

interface CommentItem {
  id: string;
  body: string;
  author_first_name: string;
  created_at: string;
}

const WAVE_BARS = [
  22, 38, 28, 52, 74, 46, 34, 66, 88, 54, 38, 70, 94, 60, 42, 78,
  50, 30, 62, 84, 56, 36, 68, 92, 58, 40, 72, 48, 32, 60, 82, 52,
  36, 64, 86, 54, 38, 70, 46, 30,
];

function parseCues(raw: unknown): TranscriptCue[] {
  if (!Array.isArray(raw)) return [];
  const out: TranscriptCue[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    if (
      typeof o.startMs === "number" &&
      typeof o.endMs === "number" &&
      typeof o.text === "string" &&
      o.text.trim()
    ) {
      out.push({
        startMs: o.startMs,
        endMs: o.endMs,
        text: o.text.trim(),
        text_en: typeof o.text_en === "string" ? o.text_en.trim() : undefined,
        words: Array.isArray(o.words) ? (o.words as TranscriptWord[]) : undefined,
      });
    }
  }
  return out;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
  const router = useRouter();
  const { user } = useAuth();
  const { isEn } = useLocale();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [cues, setCues] = useState<TranscriptCue[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [subTab, setSubTab] = useState<"comments" | "transcript">("comments");
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0.25);
  const [speed, setSpeed] = useState<"1×" | "1.25×" | "1.5×">("1×");
  const [sleepTimer, setSleepTimer] = useState<"15m" | "30m" | "Off">("15m");
  const [captionsOn, setCaptionsOn] = useState(true);
  const [draftComment, setDraftComment] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !slug) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("posts")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (cancelled) return;
      const row = (data ?? null) as PostDetail | null;
      setPost(row);

      if (row) {
        let parsed = parseCues(row.transcript_cues);
        if (row.video_id) {
          const { data: vid } = await supabase
            .from("videos")
            .select("transcript_cues")
            .eq("id", row.video_id)
            .maybeSingle();
          const vidCues = parseCues((vid as Record<string, unknown> | null)?.transcript_cues);
          if (vidCues.length > 0) parsed = vidCues;
        }
        setCues(parsed);

        const [{ data: countRow }, { data: commentRows }] = await Promise.all([
          supabase
            .from("post_like_counts")
            .select("likes_count")
            .eq("post_id", row.id)
            .maybeSingle(),
          supabase
            .from("comments")
            .select("id, body, is_official_reply, created_at")
            .eq("post_id", row.id)
            .eq("status", "visible")
            .order("created_at", { ascending: false })
            .limit(30),
        ]);
        if (!cancelled) {
          setLikesCount(countRow?.likes_count ?? 0);
          setComments(
            (commentRows ?? []).map((r) => ({
              id: r.id,
              body: r.body,
              author_first_name: r.is_official_reply ? "Galene" : "Miembro",
              created_at: r.created_at,
            }))
          );
        }
      }
      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={GaleneColors.lunaDark} />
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

  const isEpisode = post.type === "episode";
  const isVideo = post.type === "video" || Boolean(post.video_id);
  const title = isEn ? post.title : post.title_es?.trim() || post.title;
  const blocks = isEn ? post.body : post.body_es ?? post.body;
  const coverUrl = mediaPublicUrl(post.cover_key);
  const totalSec = post.duration_seconds ?? (isEpisode ? 24 * 60 : 4 * 60);
  const currentSec = Math.round(totalSec * progress);
  const currentMs = currentSec * 1000;

  const topLabel = isEpisode ? "PODCAST" : isVideo ? "VIDEO" : isEn ? "ESSAY" : "ESCRITO";
  const goldSublabel = isEpisode
    ? post.episode_number
      ? isEn
        ? `EPISODE ${post.episode_number}`
        : `EPISODIO ${post.episode_number}`
      : "PODCAST"
    : post.pillar
      ? post.pillar.toUpperCase()
      : isEn
        ? "WRITTEN BY GALENE"
        : "ESCRITO POR GALENE";

  const activeCueIdx = cues.findIndex((c) => currentMs >= c.startMs && currentMs <= c.endMs);
  const activeCue = activeCueIdx >= 0 ? cues[activeCueIdx] : cues[0] ?? null;

  const toggleLike = () => {
    setLiked((v) => {
      setLikesCount((c) => (v ? Math.max(0, c - 1) : c + 1));
      return !v;
    });
  };

  const handleLocalComment = () => {
    const text = draftComment.trim();
    if (!text) return;
    const author =
      (user?.user_metadata?.first_name as string | undefined)?.trim() ||
      (isEn ? "You" : "Tú");
    setComments((prev) => [
      { id: `local-${Date.now()}`, body: text, author_first_name: author, created_at: new Date().toISOString() },
      ...prev,
    ]);
    setDraftComment("");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar: Circular Back Arrow + Centered Type Label */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            accessibilityLabel={isEn ? "Back" : "Volver"}
            style={styles.backCircle}
          >
            <ChevronLeft size={16} color={GaleneColors.ink} strokeWidth={1.9} />
          </Pressable>
          <Text style={styles.topLabel}>{topLabel}</Text>
          <View style={styles.topSpacer} />
        </View>

        {/* Title at Top + Gold Sublabel + Like Pill */}
        <View style={styles.titleRow}>
          <View style={styles.titleCopy}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.goldSub}>{goldSublabel}</Text>
          </View>
          <Pressable
            onPress={toggleLike}
            style={[styles.likePill, liked && styles.likePillActive]}
          >
            <Text style={[styles.likeText, liked && styles.likeTextActive]}>
              {liked ? "♥" : "♡"} {likesCount}
            </Text>
          </Pressable>
        </View>

        {isEpisode ? (
          /* Midnight Editorial Podcast Stage */
          <View style={styles.playerCard}>
            <View style={styles.waveRow}>
              {WAVE_BARS.map((h, i) => {
                const filled = i < Math.round(WAVE_BARS.length * progress);
                return (
                  <Pressable
                    key={i}
                    onPress={() => setProgress((i + 1) / WAVE_BARS.length)}
                    style={[
                      styles.waveBar,
                      {
                        height: Math.max(5, Math.round((h / 100) * 40)),
                        backgroundColor: filled
                          ? GaleneColors.lunaSoft
                          : "rgba(246, 241, 233, 0.24)",
                      },
                    ]}
                  />
                );
              })}
            </View>
            <View style={styles.clockRow}>
              <Text style={styles.clockText}>{formatClock(currentSec)}</Text>
              <Text style={styles.clockText}>{formatClock(totalSec)}</Text>
            </View>

            <View style={styles.controlsRow}>
              <Pressable
                onPress={() =>
                  setSpeed((s) => (s === "1×" ? "1.25×" : s === "1.25×" ? "1.5×" : "1×"))
                }
                style={styles.controlBadge}
              >
                <Text style={styles.controlBadgeText}>{speed}</Text>
              </Pressable>

              <View style={styles.centerControls}>
                <Pressable onPress={() => setProgress((p) => Math.max(0, p - 0.08))}>
                  <Text style={styles.stepText}>-15s</Text>
                </Pressable>
                <Pressable onPress={() => setPlaying((p) => !p)} style={styles.playMainBtn}>
                  <Text style={styles.playMainText}>{playing ? "❚❚" : "▶"}</Text>
                </Pressable>
                <Pressable onPress={() => setProgress((p) => Math.min(1, p + 0.08))}>
                  <Text style={styles.stepText}>+15s</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() =>
                  setSleepTimer((t) => (t === "15m" ? "30m" : t === "30m" ? "Off" : "15m"))
                }
                style={styles.controlBadge}
              >
                <Text style={styles.sleepText}>{sleepTimer}</Text>
              </Pressable>
            </View>
          </View>
        ) : isVideo ? (
          /* Midnight Cinema Video Stage with Netflix-Style Bottom Controls + Galene Ring Progress */
          <View style={styles.videoCard}>
            <View style={styles.videoFrame}>
              {coverUrl ? (
                <Image source={{ uri: coverUrl }} style={styles.videoPoster} resizeMode="cover" />
              ) : null}
              <View style={styles.videoCenterControls}>
                <Pressable onPress={() => setProgress((p) => Math.max(0, p - 0.08))}>
                  <Text style={styles.stepText}>-10s</Text>
                </Pressable>
                <Pressable onPress={() => setPlaying((p) => !p)} style={styles.playMainBtn}>
                  <Text style={styles.playMainText}>{playing ? "❚❚" : "▶"}</Text>
                </Pressable>
                <Pressable onPress={() => setProgress((p) => Math.min(1, p + 0.08))}>
                  <Text style={styles.stepText}>+10s</Text>
                </Pressable>
              </View>

              {captionsOn && activeCue ? (
                <View style={styles.captionSafeZone}>
                  <Text style={styles.captionText}>{activeCue.text}</Text>
                </View>
              ) : null}

              <View style={styles.videoBottomBar}>
                <View style={styles.videoIconsRow}>
                  <Pressable
                    onPress={() =>
                      setSpeed((s) => (s === "1×" ? "1.25×" : s === "1.25×" ? "1.5×" : "1×"))
                    }
                  >
                    <Text style={styles.videoIconText}>{speed}</Text>
                  </Pressable>
                  <Pressable onPress={() => setCaptionsOn((v) => !v)}>
                    <Text
                      style={[
                        styles.videoIconText,
                        captionsOn && { color: GaleneColors.lunaSoft },
                      ]}
                    >
                      CC
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.progressTrackWrap}>
                  <View style={styles.progressTrack}>
                    <View
                      style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]}
                    />
                  </View>
                  <Image
                    source={require("@/assets/images/galene-ring.webp")}
                    style={[
                      styles.ringThumb,
                      { left: `${Math.round(progress * 100)}%` },
                    ]}
                    resizeMode="contain"
                  />
                </View>

                <View style={styles.clockRow}>
                  <Text style={styles.clockText}>{formatClock(currentSec)}</Text>
                  <Text style={styles.clockText}>{formatClock(totalSec)}</Text>
                </View>
              </View>
            </View>
          </View>
        ) : coverUrl ? (
          <Image source={{ uri: coverUrl }} style={styles.cover} resizeMode="cover" />
        ) : null}

        {isEpisode || isVideo ? (
          <>
            {/* Segmented Switcher: Comentarios (first) vs Transcripción */}
            <View style={styles.segmented}>
              <Pressable
                onPress={() => setSubTab("comments")}
                style={[styles.segBtn, subTab === "comments" && styles.segBtnActive]}
              >
                <Text style={[styles.segText, subTab === "comments" && styles.segTextActive]}>
                  {isEn ? `Comments (${comments.length})` : `Comentarios (${comments.length})`}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSubTab("transcript")}
                style={[styles.segBtn, subTab === "transcript" && styles.segBtnActive]}
              >
                <Text style={[styles.segText, subTab === "transcript" && styles.segTextActive]}>
                  {isEn ? "Transcript" : "Transcripción"}
                </Text>
              </Pressable>
            </View>

            {subTab === "comments" ? (
              <View style={styles.commentsSection}>
                <View style={styles.commentComposer}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>G</Text>
                  </View>
                  <TextInput
                    value={draftComment}
                    onChangeText={setDraftComment}
                    placeholder={
                      isEn ? "Share a quiet thought..." : "Comparte cómo te fue esta noche..."
                    }
                    placeholderTextColor={GaleneColors.marea}
                    style={styles.commentInput}
                  />
                  <Pressable onPress={handleLocalComment} style={styles.sendBtn}>
                    <Text style={styles.sendBtnText}>{isEn ? "Post" : "Enviar"}</Text>
                  </Pressable>
                </View>

                {comments.map((cm) => (
                  <View key={cm.id} style={styles.commentCard}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>
                        {(cm.author_first_name || "G").charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.commentBody}>
                      <Text style={styles.commentAuthor}>{cm.author_first_name}</Text>
                      <Text style={styles.commentText}>{cm.body}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : cues.length === 0 ? (
              <View style={styles.emptyTranscript}>
                <Text style={styles.emptyTranscriptText}>
                  {isEn
                    ? "Transcript will be available soon."
                    : "La transcripción estará disponible pronto."}
                </Text>
              </View>
            ) : (
              <View style={styles.karaokeList}>
                {cues.map((cue, idx) => {
                  const active = idx === activeCueIdx || (activeCueIdx === -1 && idx === 0);
                  return (
                    <Pressable
                      key={`${cue.startMs}-${idx}`}
                      onPress={() => setProgress(Math.min(1, cue.startMs / Math.max(1, totalSec * 1000)))}
                    >
                      <Text
                        style={[
                          styles.karaokeLine,
                          active ? styles.karaokeLineActive : styles.karaokeLineDim,
                        ]}
                      >
                        {cue.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        ) : (
          <View style={styles.body}>{renderBlocks(blocks)}</View>
        )}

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
    backgroundColor: GaleneColors.marfil,
  },
  center: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  notFound: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.marea,
    fontSize: 20,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 56,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
  },
  backCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: GaleneColors.marfilCard,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    alignItems: "center",
    justifyContent: "center",
  },
  topLabel: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 2.2,
  },
  topSpacer: {
    width: 36,
  },
  titleRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  titleCopy: {
    flex: 1,
  },
  title: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 32,
    lineHeight: 35,
  },
  goldSub: {
    marginTop: 6,
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 11,
    letterSpacing: 1.8,
  },
  likePill: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: GaleneColors.marfilCard,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
  },
  likePillActive: {
    backgroundColor: GaleneColors.noche,
    borderColor: GaleneColors.noche,
  },
  likeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 12,
  },
  likeTextActive: {
    color: GaleneColors.lunaSoft,
  },
  playerCard: {
    marginTop: 20,
    backgroundColor: GaleneColors.noche,
    borderRadius: 26,
    padding: 20,
  },
  waveRow: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 2,
  },
  waveBar: {
    width: 2.5,
    borderRadius: 999,
  },
  clockRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  clockText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 11,
  },
  controlsRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  controlBadge: {
    minWidth: 44,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(246, 241, 233, 0.2)",
    alignItems: "center",
  },
  controlBadgeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.bruma,
    fontSize: 11,
  },
  sleepText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 11,
  },
  centerControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  stepText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.bruma,
    fontSize: 12,
  },
  playMainBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: GaleneColors.lunaSoft,
    backgroundColor: "rgba(184, 137, 62, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  playMainText: {
    color: GaleneColors.marfil,
    fontSize: 16,
  },
  videoCard: {
    marginTop: 20,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#141729",
  },
  videoFrame: {
    height: 240,
    justifyContent: "flex-end",
  },
  videoPoster: {
    ...StyleSheet.absoluteFill,
    opacity: 0.45,
  },
  videoCenterControls: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
  },
  captionSafeZone: {
    alignSelf: "center",
    maxWidth: "90%",
    backgroundColor: "rgba(16, 19, 36, 0.85)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
  },
  captionText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 12.5,
    textAlign: "center",
  },
  videoBottomBar: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 6,
  },
  videoIconsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  videoIconText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 11.5,
  },
  progressTrackWrap: {
    height: 20,
    justifyContent: "center",
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 999,
    backgroundColor: "rgba(246, 241, 233, 0.22)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: GaleneColors.lunaSoft,
  },
  ringThumb: {
    position: "absolute",
    width: 24,
    height: 14,
    marginLeft: -12,
    top: -1,
  },
  segmented: {
    marginTop: 20,
    flexDirection: "row",
    backgroundColor: GaleneColors.marfilSoft,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: "center",
  },
  segBtnActive: {
    backgroundColor: GaleneColors.noche,
  },
  segText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marea,
    fontSize: 12.5,
  },
  segTextActive: {
    color: GaleneColors.marfil,
  },
  commentsSection: {
    marginTop: 16,
    gap: 12,
  },
  commentComposer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
  commentInput: {
    flex: 1,
    backgroundColor: GaleneColors.marfilCard,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.ink,
    fontSize: 13,
  },
  sendBtn: {
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  sendBtnText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 12,
  },
  commentCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: GaleneColors.marfilCard,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    borderRadius: 16,
    padding: 13,
  },
  commentBody: {
    flex: 1,
    gap: 3,
  },
  commentAuthor: {
    fontFamily: GaleneFonts.sansSemi,
    color: GaleneColors.ink,
    fontSize: 12,
  },
  commentText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyTranscript: {
    marginTop: 18,
    backgroundColor: GaleneColors.marfilCard,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },
  emptyTranscriptText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
  },
  karaokeList: {
    marginTop: 18,
    gap: 16,
  },
  karaokeLine: {
    fontFamily: GaleneFonts.serifMedium,
    fontSize: 22,
    lineHeight: 28,
  },
  karaokeLineActive: {
    color: GaleneColors.ink,
  },
  karaokeLineDim: {
    color: "rgba(31, 35, 64, 0.34)",
  },
  cover: {
    marginTop: 20,
    width: "100%",
    height: 220,
    borderRadius: 18,
    backgroundColor: GaleneColors.marfilSoft,
  },
  body: {
    marginTop: 24,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.marfilLine,
    paddingTop: 20,
    gap: 16,
  },
  paragraph: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.ink,
    fontSize: 15.5,
    lineHeight: 26,
  },
  heading: {
    marginTop: 10,
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 24,
    lineHeight: 29,
  },
  quoteBox: {
    borderLeftWidth: 2,
    borderLeftColor: GaleneColors.luna,
    paddingLeft: 16,
    paddingVertical: 4,
  },
  quoteText: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.ink,
    fontSize: 21,
    lineHeight: 29,
  },
  listBox: {
    gap: 8,
    paddingLeft: 6,
  },
  listItem: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.ink,
    fontSize: 15,
    lineHeight: 24,
  },
  imageWrap: {
    marginVertical: 6,
  },
  inlineImage: {
    width: "100%",
    height: 200,
    borderRadius: 14,
  },
  caption: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 12,
  },
  disclaimer: {
    marginTop: 32,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.marfilLine,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 12,
    lineHeight: 18,
  },
});
