import type { DB, Invoice, Insurance } from "./types";

export function itemsTotal(items: Array<{ qty: number; price: number }>): number {
  return items.reduce((s, i) => s + i.qty * i.price, 0);
}

export function invoiceTotal(inv: Invoice): number {
  return itemsTotal(inv.items);
}

export function insuranceAmount(inv: Invoice, insurances: Insurance[]): number {
  const ins = insurances.find((i) => i.id === inv.insuranceId);
  if (!ins || ins.share === 0) return 0;
  return Math.round((invoiceTotal(inv) * ins.share) / 100);
}

/** سهم بیمه تکمیلی از مانده پس از بیمه پایه. */
export function supplementAmount(inv: Invoice, insurances: Insurance[]): number {
  const ins = insurances.find((i) => i.id === inv.supplementalId);
  if (!ins || ins.share === 0) return 0;
  const base = Math.max(0, invoiceTotal(inv) - insuranceAmount(inv, insurances));
  return Math.min(base, Math.round((base * ins.share) / 100));
}

export function invoiceDue(inv: Invoice, insurances: Insurance[]): number {
  const afterBase = invoiceTotal(inv) - insuranceAmount(inv, insurances);
  return Math.max(0, afterBase - supplementAmount(inv, insurances));
}

export function remaining(inv: Invoice, insurances: Insurance[]): number {
  return Math.max(0, invoiceDue(inv, insurances) - inv.paid);
}

export function deriveStatus(inv: Invoice, insurances: Insurance[]): Invoice["status"] {
  if (inv.status === "باطل") return "باطل";
  return remaining(inv, insurances) <= 0 ? "پرداخت شده" : "بدهکار";
}

export function fullName(p?: { firstName: string; lastName: string } | null): string {
  if (!p) return "—";
  return `${p.firstName} ${p.lastName}`;
}

/** جمع بدهی یک بیمار از همه فاکتورهای غیرباطل. */
export function patientDebt(invoices: Invoice[], insurances: Insurance[], patientId: string): number {
  return invoices
    .filter((i) => i.patientId === patientId && i.status !== "باطل")
    .reduce((s, i) => s + remaining(i, insurances), 0);
}

/** شمارش رکوردهای وابسته، برای نمایش پیش از حذف. */
export function patientLinks(db: DB, id: string) {
  return {
    visits: db.visits.filter((v) => v.patientId === id).length,
    appointments: db.appointments.filter((a) => a.patientId === id).length,
    invoices: db.invoices.filter((i) => i.patientId === id).length,
  };
}

export function drugLinks(db: DB, id: string) {
  return {
    moves: db.stockMoves.filter((m) => m.drugId === id).length,
    prescriptions: db.visits.filter((v) => v.drugs.some((d) => d.drugId === id)).length,
  };
}

export function doctorLinks(db: DB, id: string) {
  return {
    visits: db.visits.filter((v) => v.doctorId === id).length,
    appointments: db.appointments.filter((a) => a.doctorId === id).length,
  };
}

export function serviceLinks(db: DB, id: string) {
  return db.visits.filter((v) => v.services.some((s) => s.serviceId === id)).length;
}
