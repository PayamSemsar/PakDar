import { NextResponse } from "next/server";
import { createToken, sessionCookie, verifyLogin } from "@/lib/server/auth";
import { clientIp, rejectCrossOrigin } from "@/lib/server/http-guard";
import { checkRateLimit, resetRateLimit } from "@/lib/server/rate-limit";
import { readJsonBody } from "@/lib/server/validate";

export const dynamic = "force-dynamic";

/** ۱۰ تلاش ورود در هر ۵ دقیقه برای هر IP. */
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 5 * 60_000;

export async function POST(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;

  const ip = clientIp(request);
  const limited = checkRateLimit(`login:${ip}`, LOGIN_LIMIT, LOGIN_WINDOW_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { error: `تلاش‌های ورود زیاد بود. ${limited.retryAfter} ثانیه دیگر تلاش کنید.` },
      { status: 429 }
    );
  }

  const body = await readJsonBody<{ username?: unknown; password?: unknown }>(request);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password || username.length > 64 || password.length > 200) {
    return NextResponse.json({ error: "نام کاربری و کلمه عبور را وارد کنید." }, { status: 400 });
  }

  const user = await verifyLogin(username, password);
  if (!user) {
    return NextResponse.json({ error: "نام کاربری یا کلمه عبور اشتباه است." }, { status: 401 });
  }
  resetRateLimit(`login:${ip}`);

  const response = NextResponse.json({ user });
  // بدون maxAge: کوکی نشست فقط تا بستن برنامه می‌ماند.
  response.cookies.set("pakdar_session", await createToken(user), sessionCookie(request));
  return response;
}
