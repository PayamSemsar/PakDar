import { NextResponse } from "next/server";

/**
 * ابزارهای مشترک امنیتی routeها.
 * همه درخواست‌های تغییردهنده باید از همین‌جا رد شوند تا CSRF بسته باشد.
 */

/** میزبان واقعی درخواست، با احترام به پراکسی معکوس. */
function requestHost(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-host");
  const host = forwarded ? forwarded.split(",")[0]?.trim() : request.headers.get("host");
  return host || null;
}

/** میزبان تنظیم‌شده سایت، برای وقتی پراکسی Host را عوض می‌کند. */
function publicHost(): string | null {
  const raw = process.env.PAKDAR_PUBLIC_ORIGIN || process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).host || null;
  } catch {
    return null;
  }
}

/** آیا درخواست از همین سایت آمده است؟ */
export function isSameOrigin(request: Request): boolean {
  // مرورگرها Sec-Fetch-Site را خودشان می‌گذارند و صفحه مهاجم نمی‌تواند آن را عوض کند.
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site === "cross-site" || site === "same-site") return false;

  const origin = request.headers.get("origin");
  // درخواست بدون Origin از ابزار سرور است، نه صفحه مهاجم.
  if (!origin) return true;

  try {
    const parsed = new URL(origin);
    const hosts = [requestHost(request), publicHost()].filter((h): h is string => Boolean(h));
    if (hosts.length === 0) return parsed.origin === new URL(request.url).origin;
    return hosts.includes(parsed.host);
  } catch {
    return false;
  }
}

/** اگر درخواست از سایت دیگر باشد، پاسخ ۴۰۳ آماده برمی‌گرداند. */
export function rejectCrossOrigin(request: Request): NextResponse | null {
  if (isSameOrigin(request)) return null;
  // درخواست ردشده در لاگ سرور می‌ماند تا خطای تنظیم پراکسی پیدا شود.
  console.warn("csrf-rejected", {
    url: request.url,
    origin: request.headers.get("origin"),
    host: request.headers.get("host"),
    forwardedHost: request.headers.get("x-forwarded-host"),
    site: request.headers.get("sec-fetch-site"),
  });
  return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
}

/** نشانی IP مشتری، با احترام به پراکسی معکوس. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** آیا درخواست روی HTTPS است؟ (کوکی secure فقط در این حالت) */
export function isSecureRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0]?.trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}
