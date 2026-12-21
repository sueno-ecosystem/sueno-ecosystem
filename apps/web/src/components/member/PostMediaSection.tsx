"use client";

import { useState } from "react";
import { VideoPlayer } from "@/components/VideoPlayer";
import { PodcastPlayer } from "@/components/PodcastPlayer";
import { PostComments } from "@/components/member/PostComments";
import type { TranscriptCue } from "@/lib/transcript";

export function PostMediaSection({
  mode,
  postId,
  title,
  isMember,
  membershipEnabled,
  firstName,
  commentsEnabled,
  cues,
  video,
  audioUrl,
  durationSeconds,
}: {
  mode: "video" | "podcast";
  postId: string;
  title: string;
  isMember: boolean;
  membershipEnabled: boolean;
  firstName: string | null;
  commentsEnabled: boolean;
  cues: TranscriptCue[];
  video?: {
    id: string;
    posterUrl: string | null;
    captionsEnUrl: string | null;
    captionsEsUrl: string | null;
  } | null;
  audioUrl?: string | null;
  durationSeconds?: number | null;
}) {
  const [subTab, setSubTab] = useState<"comments" | "transcript">("comments");
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{ ms: number; seq: number } | null>(null);

  const activeCueIndex = cues.findIndex(
    (c) => currentTimeMs >= c.startMs && currentTimeMs <= c.endMs
  );

  function jumpToCue(ms: number) {
    setSeekRequest((prev) => ({ ms, seq: (prev?.seq ?? 0) + 1 }));
    setCurrentTimeMs(ms);
  }

  return (
    <div className="space-y-6">
      {mode === "video" && video ? (
        <VideoPlayer
          videoId={video.id}
          title={title}
          posterUrl={video.posterUrl}
          captionsEnUrl={video.captionsEnUrl}
          captionsEsUrl={video.captionsEsUrl}
          cues={cues}
          seekRequest={seekRequest}
          onTimeUpdateMs={setCurrentTimeMs}
        />
      ) : (
        <PodcastPlayer
          audioUrl={audioUrl}
          durationSeconds={durationSeconds}
          seekRequest={seekRequest}
          onTimeUpdateMs={setCurrentTimeMs}
        />
      )}

      {/* Segmented Switcher: Comentarios (first) vs Transcripción (Apple Music word-by-word karaoke) */}
      <div className="grid grid-cols-2 gap-1 rounded-full border border-[#E6E0D6] bg-[#EFE8DC] p-1">
        <button
          type="button"
          onClick={() => setSubTab("comments")}
          className={`rounded-full py-2 text-xs font-medium transition-colors ${
            subTab === "comments" ? "bg-[#1F2340] text-[#F6F1E9]" : "text-[#5A6B7E]"
          }`}
        >
          Comentarios
        </button>
        <button
          type="button"
          onClick={() => setSubTab("transcript")}
          className={`rounded-full py-2 text-xs font-medium transition-colors ${
            subTab === "transcript" ? "bg-[#1F2340] text-[#F6F1E9]" : "text-[#5A6B7E]"
          }`}
        >
          Transcripción
        </button>
      </div>

      {subTab === "comments" ? (
        <PostComments
          postId={postId}
          isMember={isMember}
          membershipEnabled={membershipEnabled}
          firstName={firstName}
          commentsEnabled={commentsEnabled}
        />
      ) : cues.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E0D6] bg-[#FBF8F3] px-5 py-6 text-center text-sm text-[#5A6B7E]">
          La transcripción estará disponible pronto.
        </div>
      ) : (
        <div className="space-y-4 py-2">
          {cues.map((cue, idx) => {
            const isActive = idx === activeCueIndex || (activeCueIndex === -1 && idx === 0);
            const isPast = activeCueIndex !== -1 && idx < activeCueIndex;
            const words = cue.words?.length
              ? cue.words
              : cue.text.split(" ").map((word, wi, arr) => {
                  const span = Math.max(1, cue.endMs - cue.startMs);
                  const step = span / Math.max(1, arr.length);
                  return {
                    word,
                    startMs: cue.startMs + wi * step,
                    endMs: cue.startMs + (wi + 1) * step,
                  };
                });

            return (
              <button
                key={`${cue.startMs}-${idx}`}
                type="button"
                onClick={() => jumpToCue(cue.startMs)}
                className="block w-full origin-left text-left transition-transform duration-300"
                style={{ transform: isActive ? "scale(1)" : "scale(0.98)" }}
              >
                <span
                  className="ma-serif block leading-[1.24]"
                  style={{
                    fontSize: isActive ? "24px" : "21px",
                    fontWeight: isActive ? 600 : 400,
                  }}
                >
                  {isActive ? (
                    words.map((w, wi) => {
                      const lit = currentTimeMs >= w.startMs;
                      return (
                        <span
                          key={wi}
                          style={{
                            color: lit ? "#1F2340" : "rgba(31, 35, 64, 0.34)",
                            transition: "color 140ms ease",
                          }}
                        >
                          {w.word}
                          {wi < words.length - 1 ? " " : ""}
                        </span>
                      );
                    })
                  ) : (
                    <span
                      style={{
                        color: isPast ? "rgba(31, 35, 64, 0.42)" : "rgba(31, 35, 64, 0.28)",
                      }}
                    >
                      {cue.text}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
