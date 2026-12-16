import { getMediaBaseUrl } from "@/lib/site";

export type MediaKind =
  | "video"
  | "poster"
  | "captions_en"
  | "captions_es"
  | "product"
  | "store_product_image"
  | "post_cover"
  | "series_cover"
  | "podcast_cover"
  | "bundle"
  | "partner"
  | "testimonial_photo"
  | "site_og";

export type MediaVisibility = "free" | "members";

export interface PresignRequest {
  kind: MediaKind;
  entityId: string;
  contentType: string;
  sizeBytes: number;
  visibility?: MediaVisibility;
}

export interface PresignResponse {
  uploadUrl: string;
  key: string;
  publicUrl: string | null;
}

export interface MediaStorage {
  isConfigured(): boolean;
  createPresignedPut(req: PresignRequest): Promise<PresignResponse>;
}

export const MAX_VIDEO_BYTES = 3_500 * 1024 * 1024; // 3.5 GB
export const MULTIPART_PART_SIZE = 16 * 1024 * 1024; // 16 MB (equal-size parts required by R2)
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB (supports high-res mobile photos)
export const MAX_AI_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB inline cap for Gemini multimodal
export const MAX_CAPTIONS_BYTES = 2 * 1024 * 1024;

export const SAFE_AI_IMAGE_KEY_REGEX =
  /^(?:products|posts|testimonials|site\/og)\/[a-zA-Z0-9_-]{1,64}\/[a-zA-Z0-9_-]{1,64}\.(?:jpg|jpeg|png|webp|gif|avif|heic|heif)$/i;

export function computePlaybackTtlSeconds(durationSeconds: number | null | undefined): number {
  const dur =
    typeof durationSeconds === "number" && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.ceil(durationSeconds)
      : 0;
  // TTL = duration + 30 min, minimum 30 min, maximum 4 hours
  return Math.min(4 * 3600, Math.max(1800, dur + 1800));
}

// All standard raster image formats allowed; SVG explicitly blocked (XSS per docs/security.md §3.4).
export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/bmp",
  "image/tiff",
]);

export const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
  "video/x-matroska",
  "video/ogg",
  "video/mpeg",
  "video/3gpp",
  "video/x-msvideo",
]);

export function isAllowedVideoContentType(contentType: string): boolean {
  const ct = contentType.trim().toLowerCase();
  return ALLOWED_VIDEO_TYPES.has(ct) || ct.startsWith("video/");
}

export function inferMediaContentType(fileName: string, rawType: string): string {
  const clean = rawType.trim().toLowerCase();
  if (clean && clean !== "application/octet-stream") {
    return clean === "image/jpg" ? "image/jpeg" : clean;
  }
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "avif":
      return "image/avif";
    case "gif":
      return "image/gif";
    case "heic":
      return "image/heic";
    case "heif":
      return "image/heif";
    case "bmp":
      return "image/bmp";
    case "tif":
    case "tiff":
      return "image/tiff";
    case "mp4":
      return "video/mp4";
    case "mov":
      return "video/quicktime";
    case "m4v":
      return "video/x-m4v";
    case "webm":
      return "video/webm";
    case "mkv":
      return "video/x-matroska";
    case "ogv":
    case "ogg":
      return "video/ogg";
    case "avi":
      return "video/x-msvideo";
    case "vtt":
      return "text/vtt";
    case "srt":
      return "text/plain";
    default:
      return clean || "application/octet-stream";
  }
}

export function validateMediaUpload(req: PresignRequest): string | null {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(req.entityId)) {
    return "Invalid entity ID.";
  }
  if (!Number.isFinite(req.sizeBytes) || req.sizeBytes <= 0) {
    return "File size must be positive.";
  }

  const ct = req.contentType.trim().toLowerCase();

  if (req.kind === "video") {
    if (!isAllowedVideoContentType(ct)) {
      return "Formato de video no soportado. Usa MP4, MOV, WebM, M4V o MKV.";
    }
    if (req.sizeBytes > MAX_VIDEO_BYTES) return "El video supera el límite de 3.5 GB.";
    return null;
  }

  if (req.kind === "captions_en" || req.kind === "captions_es") {
    if (ct !== "text/vtt" && ct !== "text/plain" && ct !== "application/x-subrip") {
      return "Solo se aceptan subtítulos .vtt o .srt.";
    }
    if (req.sizeBytes > MAX_CAPTIONS_BYTES) return "El archivo de subtítulos es muy grande.";
    return null;
  }

  if (ct === "image/svg+xml") {
    return "Por seguridad no se permiten archivos SVG. Usa JPG, PNG, WebP, AVIF o HEIC.";
  }
  if (!ALLOWED_IMAGE_TYPES.has(ct)) {
    return "Formato de imagen no soportado. Usa JPG, PNG, WebP, AVIF, GIF o HEIC.";
  }
  if (req.sizeBytes > MAX_IMAGE_BYTES) return "La imagen supera el límite de 20 MB.";
  return null;
}

export function buildMediaKey(kind: MediaKind, entityId: string, contentType: string): string {
  switch (kind) {
    case "video":
      return `videos/${entityId}/main.mp4`;
    case "poster":
      return `posters/${entityId}.jpg`;
    case "captions_en":
      return `captions/${entityId}.en.vtt`;
    case "captions_es":
      return `captions/${entityId}.es.vtt`;
    case "product":
      return `products/${entityId}.${extForImage(contentType)}`;
    case "store_product_image":
      return `products/${entityId}/${crypto.randomUUID()}.${extForImage(contentType)}`;
    case "post_cover":
      return `posts/${entityId}/${crypto.randomUUID()}.${extForImage(contentType)}`;
    case "series_cover":
      return `series/${entityId}/${crypto.randomUUID()}.${extForImage(contentType)}`;
    case "podcast_cover":
      return `podcast/${entityId}/${crypto.randomUUID()}.${extForImage(contentType)}`;
    case "bundle":
      return `bundles/${entityId}.${extForImage(contentType)}`;
    case "partner":
      return `partners/${entityId}.png`;
    case "testimonial_photo":
      return `testimonials/${entityId}/${crypto.randomUUID()}.${extForImage(contentType)}`;
    case "site_og":
      return `site/og/${entityId}/${crypto.randomUUID()}.${extForImage(contentType)}`;
  }
}

function extForImage(contentType: string): string {
  const ct = contentType.toLowerCase();
  if (ct === "image/png") return "png";
  if (ct === "image/webp") return "webp";
  if (ct === "image/avif") return "avif";
  if (ct === "image/gif") return "gif";
  if (ct === "image/heic" || ct === "image/heif") return "heic";
  return "jpg";
}

export function getPublicBucket(): string | undefined {
  const val = process.env.R2_BUCKET_PUBLIC?.trim();
  return val ? val : undefined;
}

export function getMembersBucket(): string | undefined {
  const val = process.env.R2_BUCKET_MEMBERS?.trim();
  return val ? val : undefined;
}

function hasR2Credentials(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim()
  );
}

export function isPublicMediaConfigured(): boolean {
  return hasR2Credentials() && Boolean(getPublicBucket());
}

export function isMembersMediaConfigured(): boolean {
  return hasR2Credentials() && Boolean(getMembersBucket());
}

export function isMediaConfiguredFor(
  kind: MediaKind,
  visibility: MediaVisibility = "free"
): boolean {
  if (kind === "video" && visibility === "members") {
    return isMembersMediaConfigured();
  }
  return isPublicMediaConfigured();
}

export function missingMediaEnvVars(
  kind: MediaKind,
  visibility: MediaVisibility = "free"
): string[] {
  const missing: string[] = [];
  if (!process.env.R2_ACCOUNT_ID?.trim()) missing.push("R2_ACCOUNT_ID");
  if (!process.env.R2_ACCESS_KEY_ID?.trim()) missing.push("R2_ACCESS_KEY_ID");
  if (!process.env.R2_SECRET_ACCESS_KEY?.trim()) missing.push("R2_SECRET_ACCESS_KEY");
  if (kind === "video" && visibility === "members") {
    if (!getMembersBucket()) missing.push("R2_BUCKET_MEMBERS");
  } else if (!getPublicBucket()) {
    missing.push("R2_BUCKET_PUBLIC");
  }
  return missing;
}

export function isMediaConfigured(): boolean {
  return isPublicMediaConfigured() && isMembersMediaConfigured();
}

export function mediaPublicUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const base = getMediaBaseUrl();
  return base ? `${base}/${key}` : null;
}
