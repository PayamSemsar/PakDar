import { NextResponse } from "next/server";
import { userFromRequest } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await userFromRequest(request);
  return NextResponse.json({ user });
}
