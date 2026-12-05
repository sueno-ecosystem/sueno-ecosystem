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
  | "partner";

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
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_CAPTIONS_BYTES = 2 * 1024 * 1024;

export function computePlaybackTtlSeconds(durationSeconds: number | null | undefined): number {
  const dur =
    typeof durationSeconds === "number" && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.ceil(durationSeconds)
      : 0;
  // TTL = duration + 30 min, minimum 30 min, maximum 4 hours
  return Math.min(4 * 3600, Math.max(1800, dur + 1800));
}

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateMediaUpload(req: PresignRequest): string | null {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(req.entityId)) {
    return "Invalid entity ID.";
  }
  if (!Number.isFinite(req.sizeBytes) || req.sizeBytes <= 0) {
    return "File size must be positive.";
  }

  if (req.kind === "video") {
    if (req.contentType !== "video/mp4") return "Only MP4 (H.264 + AAC) video is accepted.";
    if (req.sizeBytes > MAX_VIDEO_BYTES) return "Video exceeds 3.5 GB limit.";
    return null;
  }

  if (req.kind === "captions_en" || req.kind === "captions_es") {
    if (req.contentType !== "text/vtt" && req.contentType !== "text/plain") {
      return "Only .vtt caption files are accepted.";
    }
    if (req.sizeBytes > MAX_CAPTIONS_BYTES) return "Captions file is too large.";
    return null;
  }

  if (!IMAGE_TYPES.has(req.contentType)) {
    return "Only JPG, PNG, or WebP images are accepted.";
  }
  if (req.sizeBytes > MAX_IMAGE_BYTES) return "Image exceeds 5 MB limit.";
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
  }
}

function extForImage(contentType: string): string {
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  return "jpg";
}

export function getPublicBucket(): string | undefined {
  return process.env.R2_BUCKET_PUBLIC || process.env.R2_BUCKET;
}

export function getMembersBucket(): string | undefined {
  return process.env.R2_BUCKET_MEMBERS;
}

export function isMediaConfigured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      getPublicBucket() &&
      getMembersBucket()
  );
}

export function mediaPublicUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.replace(/\/+$/, "");
  return base ? `${base}/${key}` : null;
}
