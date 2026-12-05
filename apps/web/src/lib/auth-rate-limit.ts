import "server-only";

const WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 5;
const EMAIL_LIMIT = 3;
const MAX_BUCKETS = 5_000;

interface Bucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, Bucket>();
const emailBuckets = new Map<string, Bucket>();
const restockIpBuckets = new Map<string, Bucket>();
const restockEmailBuckets = new Map<string, Bucket>();

function consume(map: Map<string, Bucket>, key: string, limit: number): boolean {
  const now = Date.now();
  if (map.size > MAX_BUCKETS) {
    for (const [k, b] of map) {
      if (b.timestamps.every((t) => now - t > WINDOW_MS)) {
        map.delete(k);
      }
    }
  }

  const bucket = map.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t <= WINDOW_MS);
  if (bucket.timestamps.length >= limit) {
    map.set(key, bucket);
    return false;
  }

  bucket.timestamps.push(now);
  map.set(key, bucket);
  return true;
}

export function checkMagicLinkIpLimit(ip: string): boolean {
  return consume(ipBuckets, ip, IP_LIMIT);
}

export function checkMagicLinkEmailLimit(email: string): boolean {
  return consume(emailBuckets, email.toLowerCase(), EMAIL_LIMIT);
}

export function checkRestockIpLimit(ip: string): boolean {
  return consume(restockIpBuckets, ip, 10);
}

export function checkRestockEmailLimit(email: string): boolean {
  return consume(restockEmailBuckets, email.toLowerCase(), 5);
}
