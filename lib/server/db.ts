import { promises as fs } from "fs";
import path from "path";
import type { DB } from "@/lib/types";
import { emptyDB } from "@/lib/initial-data";
import { applyOps, type DataOp } from "@/lib/ops";
import { dataDir, dataPath, readJson, writeJson } from "./paths";
import { tehranDateIso } from "@/lib/date";

type Store = { version: number; db: DB };

const FILE = "db.json";
const PREVIOUS = "db.previous.json";

// همه ذخیره‌ها پشت صف اجرا می‌شوند؛ دو درخواست همزمان به یک فایل نمی‌نویسند.
let queue: Promise<unknown> = Promise.resolve();
let lastBackupDay = "";
const KEEP_BACKUPS = 30;

/** یک نسخه از داده در روز، در پوشه backups. نسخه‌های قدیمی‌تر از ۳۰ روز پاک می‌شوند. */
async function dailyBackup(): Promise<void> {
  const day = tehranDateIso();
  if (lastBackupDay === day) return;
  try {
    const dir = path.join(dataDir(), "backups");
    await fs.mkdir(dir, { recursive: true });
    const target = path.join(dir, `db-${day}.json`);
    try {
      await fs.access(target);
    } catch {
      await fs.copyFile(dataPath(FILE), target);
    }
    const files = (await fs.readdir(dir))
      .filter((name) => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(name))
      .sort();
    while (files.length > KEEP_BACKUPS) {
      const old = files.shift();
      if (old) await fs.unlink(path.join(dir, old)).catch(() => undefined);
    }
    lastBackupDay = day;
  } catch {
    /* پشتیبان‌گیری نباید ذخیره داده را متوقف کند */
  }
}

function normalize(db: DB): DB {
  const base = emptyDB();
  return { ...base, ...db, settings: { ...base.settings, ...db.settings } } as DB;
}

export async function readStore(): Promise<Store> {
  const stored = await readJson<Store>(FILE);
  if (stored?.db) return { version: stored.version ?? 1, db: normalize(stored.db) };
  const fresh: Store = { version: 1, db: emptyDB() };
  await writeJson(FILE, fresh);
  return fresh;
}

export type ApplyResult =
  | { ok: true; version: number; db: DB }
  | { ok: false; reason: "version"; version: number; db: DB };

/**
 * تغییرها یکی‌یکی روی داده فعلی سرور اعمال می‌شوند.
 * فقط «بازگردانی پشتیبان» کل پایگاه داده را عوض می‌کند و برای آن نسخه باید یکی باشد.
 */
export async function applyStore(ops: DataOp[], baseVersion: number): Promise<ApplyResult> {
  const job = queue.then(async (): Promise<ApplyResult> => {
    const current = await readStore();
    const replacesAll = ops.some((op) => op.kind === "replace");
    if (replacesAll && current.version !== baseVersion) {
      return { ok: false, reason: "version", version: current.version, db: current.db };
    }
    const db = applyOps(current.db, ops);
    const next: Store = { version: current.version + 1, db };
    // نسخه قبلی نگه داشته می‌شود تا در صورت خرابی فایل بشود برگرداند
    await writeJson(PREVIOUS, current);
    await writeJson(FILE, next);
    await dailyBackup();
    return { ok: true, version: next.version, db };
  });
  queue = job.catch(() => undefined);
  return job;
}
