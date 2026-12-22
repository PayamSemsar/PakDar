import { NextResponse } from "next/server";
import { readConfig, readSecrets } from "@/lib/insurance-config";
import { userFromRequest } from "@/lib/server/auth";
import { INSURERS, type InsurerKey } from "@/lib/insurance";
import { createInsuranceAdapter } from "@/lib/insurance/factory";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { rejectCrossOrigin } from "@/lib/server/http-guard";
import { readJsonBody } from "@/lib/server/validate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;

  const user = await userFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  }

  // تست اتصال هر ۱۰ ثانیه یک بار برای هر کاربر.
  const rl = checkRateLimit(`insurance-test:${user.id}`, 6, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `تست اتصال بیش از حد مجاز است. ${rl.retryAfter} ثانیه دیگر تلاش کنید.` },
      { status: 429 }
    );
  }

  const body = await readJsonBody<{ provider?: unknown }>(request);
  const provider: InsurerKey =
    typeof body?.provider === "string" && INSURERS.some((i) => i.key === body.provider)
      ? (body.provider as InsurerKey)
      : "tamin";

  const config = await readConfig();
  const secrets = await readSecrets();
  const adapter = createInsuranceAdapter(provider, config, secrets);
  const result = await adapter.testConnection();
  return NextResponse.json(result);
}
