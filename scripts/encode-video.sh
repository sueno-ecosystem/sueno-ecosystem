#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Usage: $0 <input-video> [output-dir]" >&2
  exit 1
fi

INPUT="$1"
if [[ ! -f "$INPUT" ]]; then
  echo "Error: input file not found: $INPUT" >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Error: ffmpeg is not installed. Run: brew install ffmpeg" >&2
  exit 1
fi

BASENAME="$(basename "$INPUT")"
STEM="${BASENAME%.*}"
OUTDIR="${2:-$(dirname "$INPUT")}"
mkdir -p "$OUTDIR"

encode() {
  local height="$1"
  local crf="$2"
  local out="$3"

  echo "Encoding ${height}p -> $out"
  ffmpeg -y -i "$INPUT" \
    -vf "scale=-2:${height}" \
    -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -preset slow -crf "$crf" \
    -c:a aac -b:a 128k -ar 48000 -ac 2 \
    -movflags +faststart \
    "$out"
}

encode 1080 21 "${OUTDIR}/${STEM}-1080p.mp4"
encode 720 22 "${OUTDIR}/${STEM}-720p.mp4"

echo "Done:"
ls -lh "${OUTDIR}/${STEM}-1080p.mp4" "${OUTDIR}/${STEM}-720p.mp4"
