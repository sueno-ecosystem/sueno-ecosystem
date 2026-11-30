# Media Encoding & R2 Upload Guide

Galene stores video and image assets on **Cloudflare R2** (bucket: `galene-media`), self-encoded with `ffmpeg` as progressive MP4s rather than using Cloudflare Stream.

## Prerequisites

Install `ffmpeg` (macOS):

```bash
brew install ffmpeg
```

## Encoding spec

All lesson and landing videos must be encoded before upload with:

- **Video codec:** H.264 (`libx264`), `yuv420p` pixel format (required for Safari/iOS/Android hardware decode), High profile (`-profile:v high -level 4.1`), `-preset slow`, `-crf 21` (1080p) / `-crf 22` (720p)
- **Fast start:** `-movflags +faststart` (moves the `moov` atom to the front so playback and seeking start immediately over HTTP range requests)
- **Audio codec:** AAC (`-c:a aac -b:a 128k -ar 48000 -ac 2`)
- **Resolutions:** `1080p` (`scale=-2:1080`) and `720p` (`scale=-2:720`)

## Encode with `scripts/encode-video.sh`

```bash
./scripts/encode-video.sh path/to/raw-lesson.mov [output-dir]
```

This produces:

- `<name>-1080p.mp4`
- `<name>-720p.mp4`

If `output-dir` is omitted, files are written next to the source video.

## Manual ffmpeg commands

1080p:

```bash
ffmpeg -y -i input.mov \
  -vf "scale=-2:1080" \
  -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -preset slow -crf 21 \
  -c:a aac -b:a 128k -ar 48000 -ac 2 \
  -movflags +faststart \
  output-1080p.mp4
```

720p:

```bash
ffmpeg -y -i input.mov \
  -vf "scale=-2:720" \
  -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -preset slow -crf 22 \
  -c:a aac -b:a 128k -ar 48000 -ac 2 \
  -movflags +faststart \
  output-720p.mp4
```

## R2 buckets, API token & CORS

Galene uses **two separate R2 buckets** because attaching a custom domain exposes the entire bucket:

1. **`galene-media`** (public via `https://media.galenerituals.com`):
   - Serves `free` videos, posters/thumbnails, `.vtt` captions, product/bundle/partner images, and landing assets.
2. **`galene-members`** (**private**: NO custom domain, `r2.dev` disabled, no public access):
   - Stores paid (`access = 'members'`) videos.
   - Served only via short-lived presigned `GetObject` URLs (`TTL = duration_seconds + 30 min`, max `4 h`) issued by a server route after verifying `public.is_active_member()`.
   - If the player receives `403` when resuming playback after the URL expires, it requests a fresh signed URL.

- **Admin upload env vars:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_PUBLIC=galene-media`, `R2_BUCKET_MEMBERS=galene-members`, `NEXT_PUBLIC_MEDIA_BASE_URL=https://media.galenerituals.com`
- **API Token scope:** The R2 API token (`R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`) must be scoped with Object Read & Write permissions to **both** `galene-media` and `galene-members`.
- **Bucket CORS (`galene-media` and `galene-members`):** Allow `PUT` (and `GET`/`HEAD` on `galene-media` / `GET` on `galene-members`) from `https://admin.galenerituals.com`, `https://galenerituals.com`, and `http://localhost:3002` with `Content-Type` header allowed.
