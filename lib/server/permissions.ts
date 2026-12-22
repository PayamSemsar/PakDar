import type { CollectionKey } from "@/lib/types";
import type { Role } from "@/lib/roles";
import type { DataOp } from "@/lib/ops";

/**
 * اجازه نوشتن هر بخش، روی سرور بررسی می‌شود.
 * پنهان‌کردن دکمه در مرورگر کافی نیست؛ کاربر می‌تواند درخواست را مستقیم بفرستد.
 */
const WRITE_ROLES: Record<CollectionKey | "settings", Role[]> = {
  patients: ["admin", "doctor", "reception", "cashier"],
  appointments: ["admin", "doctor", "reception"],
  visits: ["admin", "doctor"],
  invoices: ["admin", "doctor", "cashier"],
  drugs: ["admin", "doctor", "reception"],
  stockMoves: ["admin", "doctor", "reception"],
  services: ["admin", "cashier"],
  insurances: ["admin", "cashier"],
  doctors: ["admin"],
  staff: ["admin"],
  specialties: ["admin"],
  cities: ["admin"],
  jobs: ["admin"],
  banks: ["admin"],
  contracts: ["admin"],
  settings: ["admin"],
};

export function canWrite(role: Role, op: DataOp): boolean {
  if (op.kind === "replace") return role === "admin";
  const target = op.kind === "settings" ? "settings" : op.key;
  return WRITE_ROLES[target]?.includes(role) ?? false;
}

export function allowedTargets(role: Role): string[] {
  return Object.entries(WRITE_ROLES)
    .filter(([, roles]) => roles.includes(role))
    .map(([key]) => key);
}
