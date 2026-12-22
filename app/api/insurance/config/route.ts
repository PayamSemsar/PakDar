import { NextResponse } from "next/server";
import { readConfig, saveConfig } from "@/lib/insurance-config";
import { userFromRequest } from "@/lib/server/auth";
import { INSURERS, type InsurerKey } from "@/lib/insurance";
import { rejectCrossOrigin } from "@/lib/server/http-guard";
import { readJsonBody } from "@/lib/server/validate";

export const dynamic = "force-dynamic";

async function requireAdmin(request: Request) {
  const user = await userFromRequest(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;
  const user = await userFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  }
  return NextResponse.json(await readConfig());
}

export async function POST(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;
  if (!(await requireAdmin(request))) {
    return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  }

  const body = await readJsonBody<{
    demo?: unknown;
    provider?: unknown;
    endpoint?: unknown;
    key?: unknown;
  }>(request);

  if (body?.demo !== undefined && typeof body.demo !== "boolean") {
    return NextResponse.json({ error: "مقدار حالت نامعتبر است." }, { status: 400 });
  }
  const provider = body?.provider as InsurerKey | undefined;
  if (!provider || !INSURERS.some((i) => i.key === provider)) {
    return NextResponse.json({ error: "بیمه‌گر نامعتبر است." }, { status: 400 });
  }
  if (body?.endpoint !== undefined && typeof body.endpoint !== "string") {
    return NextResponse.json({ error: "آدرس سرویس نامعتبر است." }, { status: 400 });
  }
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
  if (endpoint.length > 500) {
    return NextResponse.json({ error: "آدرس سرویس بیش از حد بلند است." }, { status: 400 });
  }
  if (endpoint && !/^https?:\/\/[^\s]+$/i.test(endpoint)) {
    return NextResponse.json({ error: "آدرس سرویس باید با http یا https شروع شود." }, { status: 400 });
  }
  if (body?.key !== undefined && typeof body.key !== "string") {
    return NextResponse.json({ error: "کلید دسترسی نامعتبر است." }, { status: 400 });
  }
  const incomingKey = typeof body?.key === "string" ? body.key.trim() : "";
  if (incomingKey && (incomingKey.length < 8 || incomingKey.length > 4000)) {
    return NextResponse.json({ error: "کلید دسترسی باید بین ۸ تا ۴۰۰۰ نویسه باشد." }, { status: 400 });
  }

  const config = await saveConfig({
    demo: body?.demo === undefined ? true : body.demo,
    provider,
    endpoint,
    key: incomingKey || undefined,
  });
  return NextResponse.json(config);
}
