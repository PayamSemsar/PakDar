import test from "node:test";
import assert from "node:assert/strict";
import { deriveStatus, invoiceDue, insuranceAmount, remaining, supplementAmount } from "../lib/helpers.ts";
import { applyOp, applyOps, isValidOp } from "../lib/ops.ts";
import { emptyDB } from "../lib/initial-data.ts";
import type { Invoice, Insurance } from "../lib/types.ts";

const basic: Insurance = { id: "ins_base", name: "پایه", basic: true, share: 30 };
const supp: Insurance = { id: "ins_supp", name: "تکمیلی", basic: false, share: 50 };
const insurances = [basic, supp];

function invoice(over: Partial<Invoice> = {}): Invoice {
  return {
    id: "iv_1",
    no: 1,
    patientId: "p_1",
    date: "2026-12-13",
    items: [
      { title: "ویزیت", qty: 1, price: 100000 },
      { title: "تزریقات", qty: 2, price: 50000 },
    ],
    doctorId: "",
    insuranceId: "ins_base",
    supplementalId: "",
    paid: 0,
    status: "بدهکار",
    ...over,
  };
}

test("جمع فاکتور از تعداد × مبلغ", () => {
  assert.equal(invoiceDue(invoice({ insuranceId: "" }), insurances), 200000);
});

test("سهم بیمه پایه", () => {
  assert.equal(insuranceAmount(invoice(), insurances), 60000);
});

test("سهم بیمه تکمیلی از مانده پس از بیمه پایه", () => {
  const inv = invoice({ supplementalId: "ins_supp" });
  assert.equal(supplementAmount(inv, insurances), 70000);
  assert.equal(invoiceDue(inv, insurances), 70000);
});

test("بیمه بدون سهم، مبلغ را کم نمی‌کند", () => {
  const zero: Insurance = { id: "ins_zero", name: "بدون سهم", basic: true, share: 0 };
  assert.equal(invoiceDue(invoice({ insuranceId: "ins_zero" }), [zero]), 200000);
});

test("پرداخت بیشتر از مبلغ، مانده منفی نمی‌سازد", () => {
  const inv = invoice({ insuranceId: "", paid: 500000 });
  assert.equal(remaining(inv, insurances), 0);
  assert.equal(deriveStatus(inv, insurances), "پرداخت شده");
});

test("فاکتور باطل باطل می‌ماند", () => {
  assert.equal(deriveStatus(invoice({ status: "باطل", insuranceId: "", paid: 0 }), insurances), "باطل");
});

test("افزودن دوباره یک رکورد، رکورد تکراری نمی‌سازد", () => {
  const db = emptyDB();
  const op = {
    kind: "add" as const,
    key: "patients" as const,
    item: { id: "p_1", firstName: "علی", lastName: "تست" },
  };
  const once = applyOp(db, op);
  const twice = applyOp(once, op);
  assert.equal(once.patients.length, 1);
  assert.equal(twice.patients.length, 1);
});

test("حذف بیمار، ویزیت و فاکتور و نوبت او را هم پاک می‌کند", () => {
  const db = applyOps(emptyDB(), [
    { kind: "add", key: "patients", item: { id: "p_1" } },
    { kind: "add", key: "patients", item: { id: "p_2" } },
    { kind: "add", key: "visits", item: { id: "v_1", patientId: "p_1" } },
    { kind: "add", key: "appointments", item: { id: "a_1", patientId: "p_1" } },
    { kind: "add", key: "invoices", item: { id: "i_1", patientId: "p_1" } },
    { kind: "add", key: "invoices", item: { id: "i_2", patientId: "p_2" } },
  ]);
  const after = applyOp(db, { kind: "remove", key: "patients", id: "p_1" });
  assert.equal(after.patients.length, 1);
  assert.equal(after.visits.length, 0);
  assert.equal(after.appointments.length, 0);
  assert.deepEqual(
    after.invoices.map((i) => i.id),
    ["i_2"]
  );
});

test("ویرایش تنظیمات فقط فیلدهای فرستاده‌شده را عوض می‌کند", () => {
  const db = emptyDB();
  const after = applyOp(db, { kind: "settings", changes: { phone: "02100000000" } });
  assert.equal(after.settings.phone, "02100000000");
  assert.equal(after.settings.clinicName, db.settings.clinicName);
});

test("تغییر نامعتبر رد می‌شود", () => {
  assert.equal(isValidOp({ kind: "add", key: "hack", item: { id: "x" } }), false);
  assert.equal(isValidOp({ kind: "remove", key: "patients" }), false);
  assert.equal(isValidOp({ kind: "settings", changes: { clinicName: "x" } }), true);
});
