import { NextResponse } from "next/server";
import { readConfig, readSecrets } from "@/lib/insurance-config";
import { userFromRequest } from "@/lib/server/auth";
import { INSURERS, type InquiryRequest, type InsurerKey } from "@/lib/insurance";
import { createInsuranceAdapter } from "@/lib/insurance/factory";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { clientIp, rejectCrossOrigin } from "@/lib/server/http-guard";
import { readJsonBody } from "@/lib/server/validate";
import { logInsuranceInquiry } from "@/lib/insurance/log";
import { isValidNationalId } from "@/lib/insurance/mask";

export const dynamic = "force-dynamic";

const VALID_ID = /^\d{10}$/;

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

  // ۱۰ استعلام در دقیقه برای هر کاربر و هر IP.
  const rl = checkRateLimit(`insurance:${user.id}`, 10, 60_000);
  const rlIp = checkRateLimit(`insurance-ip:${clientIp(request)}`, 30, 60_000);
  if (!rl.ok || !rlIp.ok) {
    const retryAfter = Math.max(rl.retryAfter, rlIp.retryAfter);
    return NextResponse.json(
      { error: `درخواست‌ها بیش از حد مجاز است. ${retryAfter} ثانیه دیگر تلاش کنید.` },
      { status: 429 }
    );
  }

  const body = await readJsonBody<Partial<InquiryRequest>>(request);
  if (!body || !INSURERS.some((i) => i.key === body.insurer)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }

  const nationalId = (typeof body.nationalId === "string" ? body.nationalId : "").replace(/\D/g, "");
  if (!VALID_ID.test(nationalId)) {
    return NextResponse.json({ error: "کد ملی باید ۱۰ رقم باشد." }, { status: 400 });
  }
  if (!isValidNationalId(nationalId)) {
    return NextResponse.json({ error: "کد ملی نامعتبر است." }, { status: 400 });
  }

  const insurer = body.insurer as InsurerKey;
  const birthDate = (typeof body.birthDate === "string" ? body.birthDate : "").trim();
  if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return NextResponse.json({ error: "تاریخ تولد نامعتبر است." }, { status: 400 });
  }

  const req: InquiryRequest = {
    insurer,
    nationalId,
    birthDate,
    patientCode: typeof body.patientCode === "string" ? body.patientCode.trim().slice(0, 32) : undefined,
  };

  const config = await readConfig();
  const secrets = await readSecrets();
  const adapter = createInsuranceAdapter(insurer, config, secrets);

  try {
    const result = await adapter.inquire(req);
    await logInsuranceInquiry({
      userId: user.id,
      username: user.username,
      role: user.role,
      insurer,
      nationalId,
      birthDate,
      ok: result.ok,
      eligible: result.eligible,
      source: result.source,
      message: result.message,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "استعلام انجام نشد.";
    await logInsuranceInquiry({
      userId: user.id,
      username: user.username,
      role: user.role,
      insurer,
      nationalId,
      birthDate,
      ok: false,
      message,
      errorCode: "INQUIRY_FAILED",
      errorMessage: message,
    });
    // متن خطای داخلی به مرورگر فرستاده نمی‌شود؛ فقط در لاگ سرور می‌ماند.
    return NextResponse.json({ error: "استعلام انجام نشد. دوباره تلاش کنید." }, { status: 502 });
  }
}
