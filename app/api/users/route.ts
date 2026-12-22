import { NextResponse } from "next/server";
import type { Role } from "@/lib/roles";
import { ROLES } from "@/lib/roles";
import { createUser, removeUser, toPublic, updateUser, readUsers, userFromRequest } from "@/lib/server/auth";
import { rejectCrossOrigin } from "@/lib/server/http-guard";
import { readJsonBody } from "@/lib/server/validate";

export const dynamic = "force-dynamic";

const USERNAME = /^[a-z0-9._-]{3,32}$/;

async function requireAdmin(request: Request) {
  const user = await userFromRequest(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request: Request) {
  if (!(await requireAdmin(request))) {
    return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  }
  return NextResponse.json({ users: (await readUsers()).map(toPublic) });
}

export async function POST(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });

  const body = await readJsonBody<{
    username?: unknown;
    name?: unknown;
    role?: unknown;
    password?: unknown;
  }>(request);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  const role = body?.role as Role | undefined;

  if (!USERNAME.test(username) || password.length < 6 || password.length > 200 || !role) {
    return NextResponse.json(
      { error: "نام کاربری (۳ تا ۳۲ نویسه لاتین)، نقش و کلمه عبور (حداقل ۶ نویسه) لازم است." },
      { status: 400 }
    );
  }
  if (!ROLES.includes(role)) {
    return NextResponse.json({ error: "نقش نامعتبر است." }, { status: 400 });
  }
  try {
    const user = await createUser({ username, name, role, password });
    return NextResponse.json({ user });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "ثبت نشد." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;
  if (!(await requireAdmin(request))) {
    return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  }

  const body = await readJsonBody<{
    id?: unknown;
    name?: unknown;
    role?: unknown;
    password?: unknown;
    active?: unknown;
  }>(request);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "شناسه لازم است." }, { status: 400 });

  const changes: { name?: string; role?: Role; password?: string; active?: boolean } = {};
  if (body?.name !== undefined) {
    if (typeof body.name !== "string" || body.name.length > 80) {
      return NextResponse.json({ error: "نام نامعتبر است." }, { status: 400 });
    }
    changes.name = body.name.trim();
  }
  if (body?.password !== undefined) {
    if (typeof body.password !== "string" || body.password.length < 6 || body.password.length > 200) {
      return NextResponse.json({ error: "کلمه عبور باید بین ۶ تا ۲۰۰ نویسه باشد." }, { status: 400 });
    }
    changes.password = body.password;
  }
  if (body?.role !== undefined) {
    if (typeof body.role !== "string" || !ROLES.includes(body.role as Role)) {
      return NextResponse.json({ error: "نقش نامعتبر است." }, { status: 400 });
    }
    changes.role = body.role as Role;
  }
  if (body?.active !== undefined) {
    if (typeof body.active !== "boolean") {
      return NextResponse.json({ error: "وضعیت نامعتبر است." }, { status: 400 });
    }
    changes.active = body.active;
  }

  const user = await updateUser(id, changes);
  if (!user) return NextResponse.json({ error: "کاربر پیدا نشد." }, { status: 404 });
  return NextResponse.json({ user });
}

export async function DELETE(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "شناسه لازم است." }, { status: 400 });
  if (id === admin.id) return NextResponse.json({ error: "کاربر جاری قابل حذف نیست." }, { status: 400 });
  await removeUser(id);
  return NextResponse.json({ ok: true });
}
