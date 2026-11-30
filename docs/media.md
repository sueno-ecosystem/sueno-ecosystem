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

## R2 bucket & CORS

- **Bucket:** `galene-media`
- **Public domain:** `https://media.galenerituals.com` (free videos, landing assets, thumbnails, product/bundle images only; members-only videos use short-lived signed GET URLs — see `docs/decisions.md`)
- **Admin upload env vars:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `NEXT_PUBLIC_MEDIA_BASE_URL`
- **Bucket CORS:** Allow `PUT` and `GET`/`HEAD` from `https://admin.galenerituals.com` (and `http://localhost:3002` for local dev) with `Content-Type` header allowed.
