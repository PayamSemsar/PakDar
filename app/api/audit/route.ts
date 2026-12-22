import { NextResponse } from "next/server";
import { userFromRequest } from "@/lib/server/auth";
import { readAudit } from "@/lib/server/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });
  if (user.role !== "admin") {
    return NextResponse.json({ error: "این بخش فقط برای مدیر است." }, { status: 403 });
  }
  return NextResponse.json({ entries: await readAudit(200) });
}
