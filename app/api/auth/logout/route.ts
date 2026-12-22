import { NextResponse } from "next/server";
import { sessionCookie } from "@/lib/server/auth";
import { rejectCrossOrigin } from "@/lib/server/http-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;
  const response = NextResponse.json({ ok: true });
  response.cookies.set("pakdar_session", "", { ...sessionCookie(request), maxAge: 0 });
  return response;
}
