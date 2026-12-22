import { NextResponse } from "next/server";
import { ROLE_LABEL } from "@/lib/roles";
import { isValidOp, type DataOp } from "@/lib/ops";
import { userFromRequest } from "@/lib/server/auth";
import { applyStore, readStore } from "@/lib/server/db";
import { canWrite } from "@/lib/server/permissions";
import { appendAudit } from "@/lib/server/audit";
import { FIELD_RULES } from "@/lib/server/field-rules";
import { rejectCrossOrigin } from "@/lib/server/http-guard";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { hasOnlyAllowedFields, isSafePayload, readJsonBody } from "@/lib/server/validate";

export const dynamic = "force-dynamic";

const MAX_OPS = 300;

const KIND_LABEL: Record<DataOp["kind"], string> = {
  add: "افزودن",
  patch: "ویرایش",
  remove: "حذف",
  settings: "ویرایش تنظیمات",
  replace: "بازگردانی پشتیبان",
};

/** خلاصه کوتاه تغییرها برای دفتر فعالیت. */
function describeOps(ops: DataOp[]): string {
  const text = ops
    .map((op) => (op.kind === "settings" || op.kind === "replace" ? KIND_LABEL[op.kind] : `${KIND_LABEL[op.kind]} ${op.key}`))
    .join("، ");
  return text.length > 300 ? text.slice(0, 297) + "..." : text;
}

/** فیلدهای تغییر باید در فهرست مجاز همان بخش باشند. */
function fieldsAreAllowed(op: DataOp): boolean {
  if (op.kind === "settings") return hasOnlyAllowedFields(op.changes, FIELD_RULES.settings);
  if (op.kind === "replace") return true;
  const rules = FIELD_RULES[op.key];
  if (op.kind === "add") return hasOnlyAllowedFields(op.item, rules);
  if (op.kind === "patch") return hasOnlyAllowedFields(op.changes, rules);
  return true;
}

export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });
  }
  return NextResponse.json(await readStore());
}

export async function PUT(request: Request) {
  const cross = rejectCrossOrigin(request);
  if (cross) return cross;

  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });

  // ۱۲۰ دسته تغییر در دقیقه برای هر کاربر کافی است و سرور را از حلقه نجات می‌دهد.
  const limited = checkRateLimit(`db:${user.id}`, 120, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: `تغییرها بیش از حد مجاز است. ${limited.retryAfter} ثانیه دیگر تلاش کنید.` },
      { status: 429 }
    );
  }

  const body = await readJsonBody<{ ops?: unknown; version?: unknown }>(request);
  const rawOps = body?.ops;
  if (!Array.isArray(rawOps) || rawOps.length === 0 || rawOps.length > MAX_OPS) {
    return NextResponse.json({ error: "داده نامعتبر است." }, { status: 400 });
  }
  if (!rawOps.every(isValidOp) || !rawOps.every(isSafePayload)) {
    return NextResponse.json({ error: "داده نامعتبر است." }, { status: 400 });
  }

  const ops = rawOps as DataOp[];
  if (!ops.every(fieldsAreAllowed)) {
    return NextResponse.json({ error: "داده نامعتبر است." }, { status: 400 });
  }
  if (!ops.every((op) => canWrite(user.role, op))) {
    return NextResponse.json(
      { error: `نقش «${ROLE_LABEL[user.role]}» اجازه این تغییر را ندارد.` },
      { status: 403 }
    );
  }

  const version = typeof body?.version === "number" ? body.version : -1;
  const result = await applyStore(ops, version);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: "داده روی سرور تازه‌تر است. صفحه به‌روز شد؛ بازگردانی را دوباره انجام دهید.",
        version: result.version,
        db: result.db,
      },
      { status: 409 }
    );
  }
  await appendAudit({
    at: new Date().toISOString(),
    username: user.username,
    name: user.name,
    role: user.role,
    text: describeOps(ops),
  });
  return NextResponse.json({ ok: true, version: result.version, db: result.db });
}
