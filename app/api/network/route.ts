import { networkInterfaces } from "os";
import { NextResponse } from "next/server";
import { userFromRequest } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (user?.role !== "admin") {
    return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  }
  const addresses: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === "IPv4" && !net.internal) addresses.push(net.address);
    }
  }
  const port = Number(process.env.PORT || 3000);
  return NextResponse.json({ addresses, port });
}
