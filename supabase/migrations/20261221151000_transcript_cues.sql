-- Timed Spanish captions + word-level karaoke cues (and optional AI English translation)
-- plus direct R2 audio_key for Podcast playback on web & mobile.

alter table public.posts
  add column if not exists audio_key text,
  add column if not exists transcript_cues jsonb not null default '[]'::jsonb;

alter table public.videos
  add column if not exists transcript_cues jsonb not null default '[]'::jsonb;
