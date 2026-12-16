import "server-only";

import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  MAX_AI_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MULTIPART_PART_SIZE,
  SAFE_AI_IMAGE_KEY_REGEX,
  buildMediaKey,
  computePlaybackTtlSeconds,
  getMembersBucket,
  getPublicBucket,
  isAllowedVideoContentType,
  isMediaConfigured,
  isPublicMediaConfigured,
  mediaPublicUrl,
  type MediaStorage,
  type MediaVisibility,
  type PresignRequest,
  type PresignResponse,
} from "./storage";

function createR2Client(): S3Client {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("Media storage not configured");
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

function bucketForVisibility(visibility: MediaVisibility): string {
  const bucket = visibility === "members" ? getMembersBucket() : getPublicBucket();
  if (!bucket) throw new Error("Media bucket not configured");
  return bucket;
}

class R2MediaStorage implements MediaStorage {
  isConfigured(): boolean {
    return isMediaConfigured();
  }

  async createPresignedPut(req: PresignRequest): Promise<PresignResponse> {
    const isMembersVideo = req.kind === "video" && req.visibility === "members";
    const bucket = isMembersVideo ? getMembersBucket() : getPublicBucket();
    if (!bucket) {
      throw new Error("Media storage not configured");
    }

    const key = buildMediaKey(req.kind, req.entityId, req.contentType);
    const client = createR2Client();

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: req.contentType,
      ContentLength: req.sizeBytes,
    });

    const uploadUrl = await getSignedUrl(client, command, { expiresIn: 600 });
    return {
      uploadUrl,
      key,
      publicUrl: isMembersVideo ? null : mediaPublicUrl(key),
    };
  }
}

export const mediaStorage: MediaStorage = new R2MediaStorage();

export async function startMultipartVideoUpload(params: {
  videoId: string;
  visibility: MediaVisibility;
  contentType: string;
  sizeBytes: number;
}): Promise<{ uploadId: string; key: string; partSize: number; totalParts: number }> {
  if (!isAllowedVideoContentType(params.contentType)) {
    throw new Error("Formato de video no soportado.");
  }
  if (!Number.isInteger(params.sizeBytes) || params.sizeBytes <= 0 || params.sizeBytes > MAX_VIDEO_BYTES) {
    throw new Error("El video supera el límite permitido (máx. 3.5 GB).");
  }

  const client = createR2Client();
  const bucket = bucketForVisibility(params.visibility);
  const key = buildMediaKey("video", params.videoId, params.contentType);

  const res = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      ContentType: "video/mp4",
    })
  );

  if (!res.UploadId) {
    throw new Error("Failed to initialize multipart upload.");
  }

  const totalParts = Math.ceil(params.sizeBytes / MULTIPART_PART_SIZE);
  return {
    uploadId: res.UploadId,
    key,
    partSize: MULTIPART_PART_SIZE,
    totalParts,
  };
}

export async function presignMultipartVideoPart(params: {
  videoId: string;
  visibility: MediaVisibility;
  uploadId: string;
  partNumber: number;
}): Promise<{ uploadUrl: string; partNumber: number }> {
  if (!Number.isInteger(params.partNumber) || params.partNumber < 1 || params.partNumber > 10_000) {
    throw new Error("Invalid part number.");
  }

  const client = createR2Client();
  const bucket = bucketForVisibility(params.visibility);
  const key = buildMediaKey("video", params.videoId, "video/mp4");

  const uploadUrl = await getSignedUrl(
    client,
    new UploadPartCommand({
      Bucket: bucket,
      Key: key,
      UploadId: params.uploadId,
      PartNumber: params.partNumber,
    }),
    { expiresIn: 600 }
  );

  return { uploadUrl, partNumber: params.partNumber };
}

export async function completeMultipartVideoUpload(params: {
  videoId: string;
  visibility: MediaVisibility;
  uploadId: string;
  parts: { partNumber: number; etag: string }[];
}): Promise<{ key: string; sizeBytes: number | null }> {
  const client = createR2Client();
  const bucket = bucketForVisibility(params.visibility);
  const key = buildMediaKey("video", params.videoId, "video/mp4");

  const sorted = [...params.parts].sort((a, b) => a.partNumber - b.partNumber);

  await client.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: params.uploadId,
      MultipartUpload: {
        Parts: sorted.map((p) => ({
          PartNumber: p.partNumber,
          ETag: p.etag,
        })),
      },
    })
  );

  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  return { key, sizeBytes: head.ContentLength ?? null };
}

export async function abortMultipartVideoUpload(params: {
  videoId: string;
  visibility: MediaVisibility;
  uploadId: string;
}): Promise<void> {
  const client = createR2Client();
  const bucket = bucketForVisibility(params.visibility);
  const key = buildMediaKey("video", params.videoId, "video/mp4");

  await client.send(
    new AbortMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: params.uploadId,
    })
  );
}

/**
 * Generates a playback URL for a video. Never logs signed URLs.
 */
export async function createVideoPlaybackUrl(params: {
  key: string;
  visibility: MediaVisibility;
  durationSeconds?: number | null;
}): Promise<{ url: string; expiresAt: string | null }> {
  if (params.visibility === "free") {
    const pub = mediaPublicUrl(params.key);
    if (!pub) throw new Error("Public media base URL not configured.");
    return { url: pub, expiresAt: null };
  }

  const client = createR2Client();
  const bucket = bucketForVisibility("members");
  const ttl = computePlaybackTtlSeconds(params.durationSeconds);
  const url = await getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: params.key }),
    { expiresIn: ttl }
  );
  const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
  return { url, expiresAt };
}

/**
 * Prepares a safe cross-bucket video copy (`copy -> HeadObject verify`) and returns
 * commit (delete source) and rollback (delete destination) handlers so DB update can
 * happen in between with zero data loss.
 */
export async function prepareCrossBucketVideoMove(params: {
  key: string;
  fromVisibility: MediaVisibility;
  toVisibility: MediaVisibility;
}): Promise<
  | { hasObject: false }
  | {
      hasObject: true;
      sourceBucket: string;
      destBucket: string;
      commitDeleteSource: () => Promise<void>;
      rollbackDest: () => Promise<void>;
    }
> {
  if (params.fromVisibility === params.toVisibility) {
    return { hasObject: false };
  }

  const client = createR2Client();
  const sourceBucket = bucketForVisibility(params.fromVisibility);
  const destBucket = bucketForVisibility(params.toVisibility);

  let sourceHead;
  try {
    sourceHead = await client.send(
      new HeadObjectCommand({ Bucket: sourceBucket, Key: params.key })
    );
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    if (status === 404) {
      return { hasObject: false };
    }
    throw err;
  }

  const encodedSource = `${sourceBucket}/${params.key
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/")}`;

  await client.send(
    new CopyObjectCommand({
      Bucket: destBucket,
      Key: params.key,
      CopySource: encodedSource,
      ContentType: sourceHead.ContentType ?? "video/mp4",
      MetadataDirective: "COPY",
    })
  );

  // Verify copied object exists with matching ContentLength before allowing DB update.
  try {
    const destHead = await client.send(
      new HeadObjectCommand({ Bucket: destBucket, Key: params.key })
    );
    if (
      sourceHead.ContentLength !== undefined &&
      destHead.ContentLength !== sourceHead.ContentLength
    ) {
      throw new Error("Copied object size mismatch.");
    }
  } catch (err) {
    await client
      .send(new DeleteObjectCommand({ Bucket: destBucket, Key: params.key }))
      .catch(() => {});
    throw err;
  }

  return {
    hasObject: true,
    sourceBucket,
    destBucket,
    commitDeleteSource: async () => {
      await client.send(new DeleteObjectCommand({ Bucket: sourceBucket, Key: params.key }));
    },
    rollbackDest: async () => {
      await client
        .send(new DeleteObjectCommand({ Bucket: destBucket, Key: params.key }))
        .catch(() => {});
    },
  };
}

/**
 * Deletes a video's R2 objects in their respective buckets:
 * - videoKey in galene-members (members) or public bucket (free)
 * - posterKey, captionsKey, captionsEsKey in public bucket
 */
export async function deleteVideoMediaObjects(params: {
  videoKey: string | null;
  access: MediaVisibility;
  posterKey: string | null;
  captionsKey: string | null;
  captionsEsKey: string | null;
}): Promise<{ deleted: string[]; failed: string[] }> {
  if (!isMediaConfigured()) {
    return { deleted: [], failed: [] };
  }
  const client = createR2Client();
  const publicBucket = getPublicBucket();
  const videoBucket = bucketForVisibility(params.access);

  const targets: Array<{ bucket: string; key: string }> = [];
  if (params.videoKey) targets.push({ bucket: videoBucket, key: params.videoKey });
  if (publicBucket) {
    if (params.posterKey) targets.push({ bucket: publicBucket, key: params.posterKey });
    if (params.captionsKey) targets.push({ bucket: publicBucket, key: params.captionsKey });
    if (params.captionsEsKey) targets.push({ bucket: publicBucket, key: params.captionsEsKey });
  }

  const deleted: string[] = [];
  const failed: string[] = [];
  for (const t of targets) {
    try {
      await client.send(new DeleteObjectCommand({ Bucket: t.bucket, Key: t.key }));
      deleted.push(`${t.bucket}/${t.key}`);
    } catch {
      failed.push(`${t.bucket}/${t.key}`);
    }
  }
  return { deleted, failed };
}

function detectImageMagicBytes(bytes: Uint8Array): string | null {
  if (bytes.byteLength < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // GIF: GIF8
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // ISOBMFF containers (HEIC / HEIF / AVIF): ....ftyp<brand>
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!).toLowerCase();
    if (brand === "heic" || brand === "heix" || brand === "hevc" || brand === "hevx") {
      return "image/heic";
    }
    if (brand === "mif1" || brand === "msf1") {
      return "image/heif";
    }
    if (brand === "avif" || brand === "avis") {
      return "image/avif";
    }
  }

  return null;
}

/**
 * Fetches an uploaded public R2 image via S3 SDK (no external URL fetch / SSRF)
 * and validates its magic bytes + byte limit before sending inline data to Gemini.
 */
export async function readPublicImageForAi(
  key: string
): Promise<{ dataBase64: string; mimeType: string; geminiSupported: boolean } | null> {
  if (!isPublicMediaConfigured() || !SAFE_AI_IMAGE_KEY_REGEX.test(key)) {
    return null;
  }

  const bucket = getPublicBucket();
  if (!bucket) return null;

  try {
    const client = createR2Client();
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));

    if (res.ContentLength !== undefined && res.ContentLength > MAX_AI_IMAGE_BYTES) {
      return null;
    }

    const bytes = await res.Body?.transformToByteArray();
    if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_AI_IMAGE_BYTES) {
      return null;
    }

    const detectedMime = detectImageMagicBytes(bytes);
    if (!detectedMime) {
      console.error(JSON.stringify({ event: "ai_image_magic_bytes_rejected" }));
      return null;
    }

    const geminiSupported =
      detectedMime === "image/jpeg" ||
      detectedMime === "image/png" ||
      detectedMime === "image/webp" ||
      detectedMime === "image/heic" ||
      detectedMime === "image/heif";

    return {
      dataBase64: Buffer.from(bytes).toString("base64"),
      mimeType: detectedMime,
      geminiSupported,
    };
  } catch {
    return null;
  }
}
