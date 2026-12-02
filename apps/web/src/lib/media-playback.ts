import "server-only";

import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map<string, number[]>();

export function checkPlaybackRateLimit(ipKey: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const prev = rateBuckets.get(ipKey) ?? [];
  const recent = prev.filter((t) => t > cutoff);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ipKey, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(ipKey, recent);
  // Prevent unbounded growth under synthetic traffic
  if (rateBuckets.size > 5_000) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }
  return true;
}

export function computePlaybackTtlSeconds(durationSeconds: number | null | undefined): number {
  const dur =
    typeof durationSeconds === "number" && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.ceil(durationSeconds)
      : 0;
  return Math.min(4 * 3600, Math.max(1800, dur + 1800));
}

export function isMembersR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_MEMBERS
  );
}

export async function signMembersVideoUrl(
  key: string,
  durationSeconds?: number | null
): Promise<{ url: string; expiresAt: string }> {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_MEMBERS;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Members media storage not configured.");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const ttl = computePlaybackTtlSeconds(durationSeconds);
  const url = await getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: ttl }
  );

  return {
    url,
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
  };
}
