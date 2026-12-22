/**
 * سقف درخواست در حافظه سرور. برای یک سرور Node.js کافی است؛
 * اگر روزی چند نمونه اجرا شد، باید به فروشگاه مشترک منتقل شود.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5000;

export type RateResult = { ok: boolean; retryAfter: number };

function prune(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** یک درخواست برای این کلید ثبت می‌کند. */
export function checkRateLimit(key: string, limit: number, windowMs: number): RateResult {
  const now = Date.now();
  if (buckets.size > MAX_KEYS) prune(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (bucket.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

/** پاک کردن شمارنده (مثلاً بعد از ورود موفق). */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/** فقط برای تست. */
export function clearAllRateLimits(): void {
  buckets.clear();
}
