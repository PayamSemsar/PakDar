"use client";

import { useMemo, useState } from "react";
import { Plus, Wallet, Trash2, Printer, BadgeDollarSign, Ban } from "lucide-react";
import { useData } from "@/lib/store";
import type { Invoice, InvoiceItem } from "@/lib/types";
import { Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, StatCard, StatusBadge, Table, TD, TH } from "@/components/ui";
import { faDigits, faNum, fmtDate, isoToday } from "@/lib/date";
import { fullName, insuranceAmount, invoiceDue, invoiceTotal, remaining, supplementAmount } from "@/lib/helpers";
import { Receipt, ReceiptForPrint, type ReceiptVariant } from "@/components/Receipt";
import { uid } from "@/lib/id";

export default function CashierPage() {
  const { db, add, patch } = useData();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Invoice | null>(null);
  const [payFor, setPayFor] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [printFor, setPrintFor] = useState<Invoice | null>(null);
  const [receiptMode, setReceiptMode] = useState<ReceiptVariant>("simple");
  const [error, setError] = useState("");

  const today = isoToday();
  const todayPaid = db.invoices.filter((i) => i.date === today && i.status !== "باطل").reduce((s, i) => s + i.paid, 0);
  const totalDebt = db.invoices.filter((i) => i.status !== "باطل").reduce((s, i) => s + remaining(i, db.insurances), 0);
  const openCount = db.invoices.filter((i) => i.status === "بدهکار").length;

  const filtered = useMemo(() => {
    const s = q.trim();
    const list = s
      ? db.invoices.filter((i) => {
          const p = db.patients.find((x) => x.id === i.patientId);
          return [fullName(p), String(i.no)].join(" ").includes(s);
        })
      : db.invoices;
    return [...list].sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [db.invoices, db.patients, q]);

  function openNew() {
    const patient = db.patients[0];
    setError("");
    setForm({
      id: uid("iv"),
      no: db.invoices.length ? Math.max(...db.invoices.map((i) => i.no)) + 1 : 1,
      patientId: patient?.id ?? "",
      date: today,
      items: [],
      doctorId: db.doctors[0]?.id ?? "",
      insuranceId: patient?.insuranceId ?? "",
      supplementalId: "",
      paid: 0,
      status: "بدهکار",
    });
  }

  function addItem(serviceId: string) {
    if (!form || !serviceId) return;
    const svc = db.services.find((s) => s.id === serviceId);
    if (!svc) return;
    const exist = form.items.find((i) => i.title === svc.name);
    const items: InvoiceItem[] = exist
      ? form.items.map((i) => (i.title === svc.name ? { ...i, qty: i.qty + 1 } : i))
      : [...form.items, { title: svc.name, qty: 1, price: svc.price }];
    setForm({ ...form, items });
  }

  function saveInvoice() {
    if (!form) return;
    if (!form.patientId) {
      setError("بیمار را انتخاب کنید.");
      return;
    }
    if (form.items.length === 0) {
      setError("حداقل یک خدمت اضافه کنید.");
      return;
    }
    add("invoices", form);
    setForm(null);
  }

  function applyPayment() {
    if (!payFor) return;
    const total = payFor.paid + payAmount;
    patch("invoices", payFor.id, { paid: total, status: total >= invoiceDue(payFor, db.insurances) ? "پرداخت شده" : "بدهکار" });
    setPayFor(null);
    setPayAmount(0);
  }

  return (
    <div>
      <PageHeader
        title="صندوق و فاکتور"
        subtitle="صدور فاکتور، دریافت وجه و پیگیری بدهی"
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> فاکتور جدید
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="دریافتی امروز" value={faNum(todayPaid)} hint="تومان" icon={<Wallet className="h-5 w-5" />} tone="green" />
        <StatCard label="مطالبات" value={faNum(totalDebt)} hint="تومان" icon={<BadgeDollarSign className="h-5 w-5" />} tone="rose" />
        <StatCard label="فاکتورهای باز" value={faDigits(openCount)} icon={<BadgeDollarSign className="h-5 w-5" />} tone="amber" />
        <StatCard label="کل فاکتورها" value={faDigits(db.invoices.length)} icon={<Wallet className="h-5 w-5" />} />
      </div>

      <Card className="p-4">
        <div className="mb-3">
          <SearchInput value={q} onChange={setQ} placeholder="جست‌وجو با نام بیمار یا شماره فاکتور" className="max-w-sm" />
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="فاکتوری پیدا نشد" />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>شماره</TH>
                <TH>بیمار</TH>
                <TH>تاریخ</TH>
                <TH>مبلغ کل</TH>
                <TH>سهم بیمه</TH>
                <TH>پرداختی</TH>
                <TH>مانده</TH>
                <TH>وضعیت</TH>
                <TH>عملیات</TH>
              </tr>
            </thead>
            <tbody>
              {filtered.map((i) => {
                const p = db.patients.find((x) => x.id === i.patientId);
                const rem = remaining(i, db.insurances);
                return (
                  <tr key={i.id} className="hover:bg-slate-50/60">
                    <TD className="font-bold text-brand-700">{faDigits(i.no)}</TD>
                    <TD className="font-medium text-slate-800">{fullName(p)}</TD>
                    <TD className="text-slate-500">{fmtDate(i.date)}</TD>
                    <TD className="text-slate-600">{faNum(invoiceTotal(i))}</TD>
                    <TD className="text-slate-500">{faNum(insuranceAmount(i, db.insurances))}</TD>
                    <TD className="text-emerald-600">{faNum(i.paid)}</TD>
                    <TD className={rem > 0 ? "font-medium text-rose-600" : "text-slate-400"}>{faNum(rem)}</TD>
                    <TD>
                      <StatusBadge status={i.status} />
                    </TD>
                    <TD>
                      <div className="flex items-center gap-1">
                        {rem > 0 && i.status !== "باطل" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setPayFor(i);
                              setPayAmount(rem);
                            }}
                          >
                            پرداخت
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => setPrintFor(i)}>
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        {i.status !== "باطل" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (confirm(`فاکتور ${i.no} باطل شود؟`)) patch("invoices", i.id, { status: "باطل" });
                            }}
                          >
                            <Ban className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        )}
                      </div>
                    </TD>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title="صدور فاکتور جدید"
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setForm(null)}>
              انصراف
            </Button>
            <Button onClick={saveInvoice}>ثبت فاکتور</Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="بیمار *">
                <Select
                  value={form.patientId}
                  onChange={(e) => {
                    const p = db.patients.find((x) => x.id === e.target.value);
                    setForm({ ...form, patientId: e.target.value, insuranceId: p?.insuranceId ?? "" });
                  }}
                >
                  {db.patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {fullName(p)} — {p.code}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="بیمه پایه">
                <Select value={form.insuranceId} onChange={(e) => setForm({ ...form, insuranceId: e.target.value })}>
                  <option value="">آزاد (بدون بیمه)</option>
                  {db.insurances.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} — {i.share}٪
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="بیمه تکمیلی">
                <Select value={form.supplementalId ?? ""} onChange={(e) => setForm({ ...form, supplementalId: e.target.value })}>
                  <option value="">ندارد</option>
                  {db.insurances
                    .filter((i) => !i.basic && i.id !== form.insuranceId)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} — {i.share}٪
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="پزشک">
                <Select value={form.doctorId ?? ""} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
                  <option value="">—</option>
                  {db.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="rounded-xl border border-slate-100 p-3">
              <h4 className="mb-2 text-xs font-bold text-slate-700">اقلام فاکتور</h4>
              <Select
                className="max-w-xs"
                defaultValue=""
                onChange={(e) => {
                  addItem(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="">افزودن خدمت...</option>
                {db.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {faNum(s.price)}
                  </option>
                ))}
              </Select>
              {form.items.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">هنوز قلمی اضافه نشده.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {form.items.map((it) => (
                    <li key={it.title} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                      <span className="text-slate-700">{it.title}</span>
                      <span className="flex items-center gap-2">
                        <Input
                          type="number"
                          className="w-16 py-1 text-center"
                          value={it.qty}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              items: form.items.map((x) => (x.title === it.title ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)),
                            })
                          }
                        />
                        <span className="w-24 text-left text-slate-500">{faNum(it.qty * it.price)}</span>
                        <button onClick={() => setForm({ ...form, items: form.items.filter((x) => x.title !== it.title) })} className="text-rose-500">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="پرداخت اولیه">
                <Input type="number" value={form.paid} onChange={(e) => setForm({ ...form, paid: Number(e.target.value) })} />
              </Field>
              <div className="rounded-xl bg-brand-50/60 p-3 text-xs text-brand-900">
                <p>جمع کل: {faNum(invoiceTotal(form))}</p>
                <p className="mt-1">سهم بیمه پایه: {faNum(insuranceAmount(form, db.insurances))}</p>
                <p className="mt-1">سهم بیمه تکمیلی: {faNum(supplementAmount(form, db.insurances))}</p>
                <p className="mt-1 font-bold">قابل پرداخت: {faNum(invoiceDue(form, db.insurances))}</p>
              </div>
            </div>
            {error && <p className="text-xs text-rose-600">{error}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={!!payFor}
        onClose={() => setPayFor(null)}
        title="دریافت وجه"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPayFor(null)}>
              انصراف
            </Button>
            <Button onClick={applyPayment}>ثبت پرداخت</Button>
          </>
        }
      >
        {payFor && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              فاکتور {faDigits(payFor.no)} — {fullName(db.patients.find((p) => p.id === payFor.patientId))}
            </p>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
              <p>
                <span className="block text-slate-400">مبلغ کل</span>
                {faNum(invoiceTotal(payFor))}
              </p>
              <p>
                <span className="block text-slate-400">پرداخت‌شده</span>
                {faNum(payFor.paid)}
              </p>
              <p>
                <span className="block text-slate-400">مانده</span>
                <span className="font-bold text-rose-600">{faNum(remaining(payFor, db.insurances))}</span>
              </p>
            </div>
            <Field label="مبلغ دریافتی (تومان)">
              <Input type="number" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
            </Field>
            <p className="text-[11px] text-slate-400">پس از تسویه کامل، وضعیت فاکتور «پرداخت شده» می‌شود.</p>
          </div>
        )}
      </Modal>

      <Modal open={!!printFor} onClose={() => setPrintFor(null)} title="چاپ فیش" wide>
        {printFor && (
          <div className="space-y-3">
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  onClick={() => setReceiptMode("simple")}
                  className={
                    "rounded-lg px-3 py-1.5 text-xs font-medium " +
                    (receiptMode === "simple" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500")
                  }
                >
                  فیش ساده
                </button>
                <button
                  onClick={() => setReceiptMode("full")}
                  className={
                    "rounded-lg px-3 py-1.5 text-xs font-medium " +
                    (receiptMode === "full" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500")
                  }
                >
                  فیش کامل (بیمه)
                </button>
              </div>
              <Button onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> چاپ
              </Button>
            </div>
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2">
              <Receipt invoice={printFor} variant={receiptMode} />
            </div>
            <ReceiptForPrint invoice={printFor} variant={receiptMode} />
          </div>
        )}
      </Modal>
    </div>
  );
}
