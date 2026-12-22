"use client";

import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, FileText, Phone, UserRound } from "lucide-react";
import { useData } from "@/lib/store";
import type { Patient } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, Table, TD, TH, Textarea } from "@/components/ui";
import { ageFromBirth, faDigits, fmtDate, isoToday } from "@/lib/date";
import { fullName, invoiceTotal, patientDebt, patientLinks } from "@/lib/helpers";
import { uid } from "@/lib/id";

const PAGE_SIZE = 50;

const blank = (code: string): Omit<Patient, "id"> => ({
  code,
  firstName: "",
  lastName: "",
  nationalId: "",
  phone: "",
  gender: "مرد",
  birthDate: "",
  insuranceId: "",
  address: "",
  notes: "",
  createdAt: isoToday(),
});

export default function PatientsPage() {
  const { db, add, patch, remove } = useData();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Patient | null>(null);
  const [detail, setDetail] = useState<Patient | null>(null);
  const [error, setError] = useState("");
  // فهرست طولانی صفحه‌بندی می‌شود تا با هزاران بیمار کند نشود.
  const [shown, setShown] = useState(PAGE_SIZE);

  const nextCode = String(Math.max(1000, ...db.patients.map((p) => Number(p.code) || 0)) + 1);

  const filtered = useMemo(() => {
    const s = q.trim();
    if (!s) return db.patients;
    return db.patients.filter((p) =>
      [p.firstName, p.lastName, p.phone, p.nationalId, p.code].join(" ").includes(s)
    );
  }, [db.patients, q]);

  const visible = filtered.slice(0, shown);

  function openNew() {
    setError("");
    setForm({ id: uid("p"), ...blank(nextCode) });
  }

  function save() {
    if (!form) return;
    if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim()) {
      setError("نام، نام خانوادگی و شماره تماس الزامی است.");
      return;
    }
    if (db.patients.some((p) => p.id === form.id)) patch("patients", form.id, form);
    else add("patients", form);
    setForm(null);
  }

  const patientVisits = detail ? db.visits.filter((v) => v.patientId === detail.id) : [];
  const patientInvoices = detail ? db.invoices.filter((i) => i.patientId === detail.id) : [];

  return (
    <div>
      <PageHeader
        title="بیماران"
        subtitle={`${faDigits(db.patients.length)} بیمار ثبت‌شده`}
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> بیمار جدید
          </Button>
        }
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="جست‌وجو با نام، تلفن یا کد پرونده" className="w-full max-w-sm" />
          <div className="mr-auto text-xs text-slate-400">برای دیدن پرونده روی «پرونده» بزنید.</div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="بیماری پیدا نشد" text="عبارت جست‌وجو را تغییر دهید یا بیمار جدید ثبت کنید." />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>کد پرونده</TH>
                <TH>نام و نام خانوادگی</TH>
                <TH>جنسیت</TH>
                <TH>تلفن</TH>
                <TH>بیمه</TH>
                <TH>بدهی</TH>
                <TH>عملیات</TH>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const debt = patientDebt(db.invoices, db.insurances, p.id);
                const ins = db.insurances.find((i) => i.id === p.insuranceId);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <TD className="font-medium text-brand-700">{faDigits(p.code)}</TD>
                    <TD>
                      <p className="font-medium text-slate-800">{fullName(p)}</p>
                      <p className="text-[11px] text-slate-400">
                        {ageFromBirth(p.birthDate) > 0 ? `${faDigits(ageFromBirth(p.birthDate))} ساله` : "سن نامشخص"}
                      </p>
                    </TD>
                    <TD className="text-slate-500">{p.gender}</TD>
                    <TD className="text-slate-500" dir="ltr">
                      {faDigits(p.phone)}
                    </TD>
                    <TD>{ins ? <Badge tone="blue">{ins.name}</Badge> : <span className="text-slate-400">—</span>}</TD>
                    <TD>
                      {debt > 0 ? (
                        <span className="font-medium text-rose-600">{faDigits(debt.toLocaleString("en-US"))}</span>
                      ) : (
                        <span className="text-emerald-600">تسویه</span>
                      )}
                    </TD>
                    <TD>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="secondary" onClick={() => setDetail(p)}>
                          <FileText className="h-3.5 w-3.5" /> پرونده
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setForm(p)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const links = patientLinks(db, p.id);
                            const extra = links.visits + links.appointments + links.invoices;
                            const note = extra
                              ? ` همراه ${links.visits} ویزیت، ${links.appointments} نوبت و ${links.invoices} فاکتور مرتبط هم حذف می‌شود.`
                              : "";
                            if (confirm(`پرونده ${fullName(p)} حذف شود؟${note}`)) remove("patients", p.id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </TD>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {filtered.length > shown && (
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              نمایش {faDigits(visible.length)} از {faDigits(filtered.length)} بیمار
            </span>
            <Button size="sm" variant="secondary" onClick={() => setShown(shown + PAGE_SIZE)}>
              نمایش بیشتر
            </Button>
          </div>
        )}
      </Card>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={db.patients.some((p) => p.id === form?.id) ? "ویرایش بیمار" : "ثبت بیمار جدید"}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setForm(null)}>
              انصراف
            </Button>
            <Button onClick={save}>ذخیره</Button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام *">
              <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </Field>
            <Field label="نام خانوادگی *">
              <Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </Field>
            <Field label="کد ملی">
              <Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
            </Field>
            <Field label="تلفن همراه *">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" />
            </Field>
            <Field label="جنسیت">
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Patient["gender"] })}>
                <option value="مرد">مرد</option>
                <option value="زن">زن</option>
              </Select>
            </Field>
            <Field label="تاریخ تولد (میلادی)">
              <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} dir="ltr" />
            </Field>
            <Field label="بیمه">
              <Select value={form.insuranceId} onChange={(e) => setForm({ ...form, insuranceId: e.target.value })}>
                <option value="">بدون بیمه</option>
                {db.insurances.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="کد پرونده">
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </Field>
            <Field label="آدرس" className="sm:col-span-2">
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
            <Field label="یادداشت" className="sm:col-span-2">
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            {error && <p className="text-xs text-rose-600 sm:col-span-2">{error}</p>}
          </div>
        )}
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`پرونده ${fullName(detail)}`} wide>
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3">
              <p>
                <span className="text-slate-400">کد پرونده: </span>
                {faDigits(detail.code)}
              </p>
              <p className="flex items-center gap-1">
                <Phone className="h-3 w-3 text-slate-400" />
                <span dir="ltr">{faDigits(detail.phone)}</span>
              </p>
              <p>
                <span className="text-slate-400">کد ملی: </span>
                {faDigits(detail.nationalId || "—")}
              </p>
              <p>
                <span className="text-slate-400">جنسیت: </span>
                {detail.gender}
              </p>
              <p>
                <span className="text-slate-400">سن: </span>
                {faDigits(ageFromBirth(detail.birthDate))} سال
              </p>
              <p>
                <span className="text-slate-400">بیمه: </span>
                {db.insurances.find((i) => i.id === detail.insuranceId)?.name ?? "آزاد"}
              </p>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-700">ویزیت‌ها ({faDigits(patientVisits.length)})</h4>
              {patientVisits.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">ویزیتی ثبت نشده</p>
              ) : (
                <ul className="space-y-2">
                  {patientVisits.map((v) => (
                    <li key={v.id} className="rounded-xl border border-slate-100 p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-700">
                          {db.doctors.find((d) => d.id === v.doctorId)?.name} — {fmtDate(v.date)}
                        </p>
                        <Badge tone="blue">{v.diagnosis || "بدون تشخیص"}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">شکایت: {v.complaint || "—"}</p>
                      {v.drugs.length > 0 && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          دارو:{" "}
                          {v.drugs
                            .map((d) => `${db.drugs.find((x) => x.id === d.drugId)?.name ?? ""} (${faDigits(d.qty)})`)
                            .join("، ")}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-700">فاکتورها ({faDigits(patientInvoices.length)})</h4>
              {patientInvoices.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">فاکتوری ثبت نشده</p>
              ) : (
                <ul className="space-y-2">
                  {patientInvoices.map((i) => (
                    <li key={i.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                      <span className="text-slate-600">
                        فاکتور {faDigits(i.no)} — {fmtDate(i.date)}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-slate-500">{faDigits(invoiceTotal(i).toLocaleString("en-US"))} تومان</span>
                        <Badge tone={i.status === "پرداخت شده" ? "green" : i.status === "بدهکار" ? "rose" : "slate"}>{i.status}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-brand-50/60 px-3 py-2 text-[11px] text-brand-800">
              <UserRound className="h-4 w-4" />
              پرونده الکترونیک شامل ویزیت‌ها، نسخه‌ها و سوابق مالی است.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
