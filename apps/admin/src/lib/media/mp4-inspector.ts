export interface Mp4InspectionResult {
  ok: boolean;
  error?: string;
  videoCodec?: string | null;
  audioCodec?: string | null;
  fastStart?: boolean;
}

const MAX_MOOV_BYTES = 32 * 1024 * 1024; // 32 MB safety cap for moov metadata box
const H264_FOURCCS = new Set(["avc1", "avc3"]);
const AAC_FOURCCS = new Set(["mp4a"]);

const CODEC_FRIENDLY_NAMES: Record<string, string> = {
  hvc1: "HEVC (H.265)",
  hev1: "HEVC (H.265)",
  vp09: "VP9",
  av01: "AV1",
  mp4v: "MPEG-4 Part 2",
  apch: "Apple ProRes",
  apcn: "Apple ProRes",
  Opus: "Opus",
  "ac-3": "AC-3 (Dolby Digital)",
  "ec-3": "E-AC-3",
};

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

function readUint64AsNumber(view: DataView, offset: number): number {
  const high = view.getUint32(offset, false);
  const low = view.getUint32(offset + 4, false);
  return high * 2 ** 32 + low;
}

function parseMoovCodecs(moovBytes: Uint8Array): {
  videoCodec: string | null;
  audioCodec: string | null;
} {
  const view = new DataView(moovBytes.buffer, moovBytes.byteOffset, moovBytes.byteLength);
  let videoCodec: string | null = null;
  let audioCodec: string | null = null;

  function readBoxHeader(pos: number, end: number): { type: string; headerSize: number; size: number } | null {
    if (pos + 8 > end) return null;
    let size = view.getUint32(pos, false);
    const type = readFourCC(view, pos + 4);
    let headerSize = 8;
    if (size === 1) {
      if (pos + 16 > end) return null;
      size = readUint64AsNumber(view, pos + 8);
      headerSize = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < headerSize || pos + size > end) return null;
    return { type, headerSize, size };
  }

  function scanTrak(start: number, end: number) {
    let handler: string | null = null;
    let sampleEntry: string | null = null;

    function walk(pos: number, limit: number) {
      let cur = pos;
      while (cur + 8 <= limit) {
        const box = readBoxHeader(cur, limit);
        if (!box) break;
        const bodyStart = cur + box.headerSize;
        const bodyEnd = cur + box.size;

        if (box.type === "mdia" || box.type === "minf" || box.type === "stbl") {
          walk(bodyStart, bodyEnd);
        } else if (box.type === "hdlr") {
          // FullBox: version(1) + flags(3) + pre_defined(4) + handler_type(4)
          if (bodyStart + 12 <= bodyEnd) {
            handler = readFourCC(view, bodyStart + 8);
          }
        } else if (box.type === "stsd") {
          // FullBox: version(1) + flags(3) + entry_count(4) + first SampleEntry(size(4)+format(4))
          if (bodyStart + 16 <= bodyEnd) {
            const count = view.getUint32(bodyStart + 4, false);
            if (count > 0) {
              sampleEntry = readFourCC(view, bodyStart + 12);
            }
          }
        }

        cur = bodyEnd;
      }
    }

    walk(start, end);

    if (handler === "vide" && sampleEntry && !videoCodec) {
      videoCodec = sampleEntry;
    } else if (handler === "soun" && sampleEntry && !audioCodec) {
      audioCodec = sampleEntry;
    }
  }

  // Walk top-level children of moov
  let cursor = 0;
  while (cursor + 8 <= moovBytes.byteLength) {
    const box = readBoxHeader(cursor, moovBytes.byteLength);
    if (!box) break;
    if (box.type === "trak") {
      scanTrak(cursor + box.headerSize, cursor + box.size);
    }
    cursor += box.size;
  }

  return { videoCodec, audioCodec };
}

/**
 * Pure slice-based MP4 inspector (works in browser via File.slice and in Node tests).
 * Validates:
 *   1. Valid MP4 container (rejects WebM, QuickTime MOV, non-MP4)
 *   2. Fast-start layout (moov before mdat)
 *   3. H.264 (avc1/avc3) video codec
 *   4. AAC (mp4a) audio codec (when an audio track is present)
 */
export async function inspectMp4Slices(
  readSlice: (start: number, end: number) => Promise<Uint8Array>,
  fileSize: number
): Promise<Mp4InspectionResult> {
  if (fileSize < 16) {
    return { ok: false, error: "File is too small to be a valid MP4 video." };
  }

  const head = await readSlice(0, Math.min(32, fileSize));
  if (head.byteLength >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return {
      ok: false,
      error: "WebM files are not supported. Please export as MP4 (H.264 + AAC) with Fast Start enabled.",
    };
  }

  let offset = 0;
  let hasFtyp = false;
  let majorBrand = "";
  let moovOffset = -1;
  let moovBodyOffset = -1;
  let moovBodySize = 0;
  let mdatOffset = -1;
  let safetyCounter = 0;

  while (offset + 8 <= fileSize && safetyCounter < 512) {
    safetyCounter += 1;
    const headerBuf = await readSlice(offset, Math.min(offset + 16, fileSize));
    if (headerBuf.byteLength < 8) break;

    const view = new DataView(headerBuf.buffer, headerBuf.byteOffset, headerBuf.byteLength);
    let size = view.getUint32(0, false);
    const type = readFourCC(view, 4);
    let headerSize = 8;

    if (size === 1) {
      if (headerBuf.byteLength < 16) break;
      size = readUint64AsNumber(view, 8);
      headerSize = 16;
    } else if (size === 0) {
      size = fileSize - offset;
    }

    if (size < headerSize || offset + size > fileSize) break;

    if (type === "ftyp") {
      hasFtyp = true;
      if (size >= headerSize + 4) {
        const brandBuf = await readSlice(offset + headerSize, offset + headerSize + 4);
        majorBrand = String.fromCharCode(brandBuf[0], brandBuf[1], brandBuf[2], brandBuf[3]);
      }
    } else if (type === "moov" && moovOffset === -1) {
      moovOffset = offset;
      moovBodyOffset = offset + headerSize;
      moovBodySize = size - headerSize;
    } else if (type === "mdat" && mdatOffset === -1) {
      mdatOffset = offset;
    }

    if (hasFtyp && moovOffset !== -1 && mdatOffset !== -1) {
      break;
    }

    offset += size;
  }

  if (!hasFtyp) {
    return {
      ok: false,
      error: "This file is not a valid MP4 video. Please export as MP4 (H.264 + AAC) with Fast Start.",
    };
  }

  if (majorBrand === "qt  ") {
    return {
      ok: false,
      error: "QuickTime (.mov) files are not supported. Please export as MP4 (H.264 + AAC) with Fast Start.",
    };
  }

  if (moovOffset === -1) {
    return {
      ok: false,
      error: "Could not find MP4 metadata (moov atom). Please re-export as MP4 (H.264 + AAC) with Fast Start.",
    };
  }

  const fastStart = mdatOffset === -1 || moovOffset < mdatOffset;
  if (!fastStart) {
    return {
      ok: false,
      fastStart: false,
      error:
        "This MP4 is not fast-start (metadata is at the end of the file). Please re-export with \"Optimize for web / Fast start\" enabled so playback starts instantly.",
    };
  }

  if (moovBodySize > MAX_MOOV_BYTES) {
    return {
      ok: false,
      fastStart: true,
      error: "MP4 metadata header is unexpectedly large (>32 MB).",
    };
  }

  const moovBytes = await readSlice(moovBodyOffset, moovBodyOffset + moovBodySize);
  const { videoCodec, audioCodec } = parseMoovCodecs(moovBytes);

  if (!videoCodec) {
    return {
      ok: false,
      fastStart: true,
      error: "No video track found in this MP4 file.",
    };
  }

  if (!H264_FOURCCS.has(videoCodec)) {
    const friendly = CODEC_FRIENDLY_NAMES[videoCodec] ?? videoCodec;
    return {
      ok: false,
      videoCodec,
      audioCodec,
      fastStart: true,
      error: `Unsupported video codec (${friendly}). Please export as MP4 using H.264 video + AAC audio with Fast Start.`,
    };
  }

  if (audioCodec && !AAC_FOURCCS.has(audioCodec)) {
    const friendly = CODEC_FRIENDLY_NAMES[audioCodec] ?? audioCodec;
    return {
      ok: false,
      videoCodec,
      audioCodec,
      fastStart: true,
      error: `Unsupported audio codec (${friendly}). Please export as MP4 using H.264 video + AAC audio.`,
    };
  }

  return {
    ok: true,
    videoCodec,
    audioCodec,
    fastStart: true,
  };
}

export async function inspectMp4File(file: File): Promise<Mp4InspectionResult> {
  return inspectMp4Slices(
    async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer()),
    file.size
  );
}
