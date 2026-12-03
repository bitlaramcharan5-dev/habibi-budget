// Tiny in-memory sliding-window rate limiter for API routes.
// Single Render instance, so memory is enough; it resets on deploy/restart.

interface Bucket { hits: number[] }

const buckets = new Map<string, Bucket>();

// Remove keys that have been idle so the map does not grow forever.
function prune(now: number) {
  if (buckets.size < 5000) return;
  buckets.forEach((b, k) => {
    if (!b.hits.length || now - b.hits[b.hits.length - 1] > 3600_000) buckets.delete(k);
  });
}

export interface RateResult { allowed: boolean; retryAfterSec: number; remaining: number }

export function rateLimit(key: string, max: number, windowMs: number): RateResult {
  const now = Date.now();
  prune(now);
  let b = buckets.get(key);
  if (!b) { b = { hits: [] }; buckets.set(key, b); }
  b.hits = b.hits.filter(t => now - t < windowMs);
  if (b.hits.length >= max) {
    const oldest = b.hits[0];
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)), remaining: 0 };
  }
  b.hits.push(now);
  return { allowed: true, retryAfterSec: 0, remaining: max - b.hits.length };
}

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}
