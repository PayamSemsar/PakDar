import type { CollectionKey, DB } from "./types";

/**
 * یک تغییر کوچک. فقط همین تغییر به سرور فرستاده می‌شود،
 * نه کل پایگاه داده؛ پس تغییر همزمان دو کاربر همدیگر را پاک نمی‌کند.
 */
export type DataOp =
  | { kind: "add"; key: CollectionKey; item: Record<string, unknown> & { id: string } }
  | { kind: "patch"; key: CollectionKey; id: string; changes: Record<string, unknown> }
  | { kind: "remove"; key: CollectionKey; id: string }
  | { kind: "settings"; changes: Record<string, unknown> }
  | { kind: "replace"; db: DB };

/** حذف یک رکورد همراه با همه ارجاع‌های وابسته، تا داده یتیم نماند. */
function removeWithCascade(db: DB, key: CollectionKey, id: string): DB {
  switch (key) {
    case "patients":
      return {
        ...db,
        patients: db.patients.filter((p) => p.id !== id),
        visits: db.visits.filter((v) => v.patientId !== id),
        appointments: db.appointments.filter((a) => a.patientId !== id),
        invoices: db.invoices.filter((i) => i.patientId !== id),
      };
    case "drugs":
      return {
        ...db,
        drugs: db.drugs.filter((d) => d.id !== id),
        stockMoves: db.stockMoves.filter((m) => m.drugId !== id),
        visits: db.visits.map((v) =>
          v.drugs.some((d) => d.drugId === id) ? { ...v, drugs: v.drugs.filter((d) => d.drugId !== id) } : v
        ),
      };
    case "insurances":
      return {
        ...db,
        insurances: db.insurances.filter((i) => i.id !== id),
        patients: db.patients.map((p) => (p.insuranceId === id ? { ...p, insuranceId: "" } : p)),
        invoices: db.invoices.map((i) => (i.insuranceId === id ? { ...i, insuranceId: "" } : i)),
      };
    case "specialties":
      return {
        ...db,
        specialties: db.specialties.filter((s) => s.id !== id),
        doctors: db.doctors.map((d) => (d.specialtyId === id ? { ...d, specialtyId: "" } : d)),
      };
    default:
      return { ...db, [key]: (db[key] as Array<{ id: string }>).filter((x) => x.id !== id) } as DB;
  }
}

/** اعمال یک تغییر روی پایگاه داده. همان تابع در مرورگر و سرور اجرا می‌شود. */
export function applyOp(db: DB, op: DataOp): DB {
  switch (op.kind) {
    case "add": {
      const list = db[op.key] as unknown as Array<{ id: string }>;
      // اگر همین شناسه قبلاً ثبت شده باشد (ارسال دوباره)، رکورد تکرار نمی‌شود
      if (list.some((x) => x.id === op.item.id)) return db;
      return { ...db, [op.key]: [op.item, ...list] } as unknown as DB;
    }
    case "patch": {
      const list = db[op.key] as unknown as Array<{ id: string }>;
      return {
        ...db,
        [op.key]: list.map((x) => (x.id === op.id ? { ...x, ...op.changes } : x)),
      } as unknown as DB;
    }
    case "remove":
      return removeWithCascade(db, op.key, op.id);
    case "settings":
      return { ...db, settings: { ...db.settings, ...op.changes } };
    case "replace":
      return op.db;
  }
}

export function applyOps(db: DB, ops: DataOp[]): DB {
  return ops.reduce((acc, op) => applyOp(acc, op), db);
}

export const COLLECTION_KEYS: CollectionKey[] = [
  "patients",
  "doctors",
  "specialties",
  "staff",
  "drugs",
  "services",
  "insurances",
  "visits",
  "appointments",
  "invoices",
  "stockMoves",
  "cities",
  "jobs",
  "banks",
  "contracts",
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** بررسی ساختار تغییرهایی که از شبکه می‌رسد. */
export function isValidOp(input: unknown): input is DataOp {
  if (!isPlainObject(input)) return false;
  const op = input;
  switch (op.kind) {
    case "add":
      return (
        COLLECTION_KEYS.includes(op.key as CollectionKey) &&
        isPlainObject(op.item) &&
        typeof (op.item as { id?: unknown }).id === "string"
      );
    case "patch":
      return (
        COLLECTION_KEYS.includes(op.key as CollectionKey) &&
        typeof op.id === "string" &&
        isPlainObject(op.changes)
      );
    case "remove":
      return COLLECTION_KEYS.includes(op.key as CollectionKey) && typeof op.id === "string";
    case "settings":
      return isPlainObject(op.changes);
    case "replace":
      return isPlainObject(op.db) && Array.isArray((op.db as { patients?: unknown }).patients);
    default:
      return false;
  }
}
