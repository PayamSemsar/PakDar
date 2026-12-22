"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, Printer, ReceiptText, Eye, Stethoscope } from "lucide-react";
import { useData } from "@/lib/store";
import type { Visit, VisitDrug, VisitItem } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, StatusBadge, Table, TD, TH, Textarea } from "@/components/ui";
import { faDigits, faNum, fmtDate, isoToday, parseJalaliText, todayJalali } from "@/lib/date";
import { fullName, itemsTotal } from "@/lib/helpers";
import { uid } from "@/lib/id";

const PAGE_SIZE = 50;

export default function VisitsPage() {
  const { db, add, patch } = useData();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Visit | null>(null);
  const [jalaliDate, setJalaliDate] = useState("");
  const [viewing, setViewing] = useState<Visit | null>(null);
  const [error, setError] = useState("");
  // فهرست طولانی صفحه‌بندی می‌شود تا با هزاران ویزیت کند نشود.
  const [shown, setShown] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const s = q.trim();
    const list = s
      ? db.visits.filter((v) => {
          const p = db.patients.find((x) => x.id === v.patientId);
          return [fullName(p), v.diagnosis, v.complaint].join(" ").includes(s);
        })
      : db.visits;
    return [...list].sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [db.visits, db.patients, q]);

  const visible = filtered.slice(0, shown);

  function openNew(patientId = db.patients[0]?.id ?? "", doctorId = db.doctors[0]?.id ?? "") {
    const j = todayJalali();
    setJalaliDate(`${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
    setError("");
    setForm({
      id: uid("vs"),
      patientId,
      doctorId,
      date: isoToday(),
      complaint: "",
      diagnosis: "",
      notes: "",
      services: [],
      drugs: [],
      status: "در حال ویزیت",
    });
  }

  function addServiceLine(serviceId: string, qty: number) {
    if (!form || !serviceId) return;
    const svc = db.services.find((s) => s.id === serviceId);
    if (!svc) return;
    const exists = form.services.find((s) => s.serviceId === serviceId);
    const services: VisitItem[] = exists
      ? form.services.map((s) => (s.serviceId === serviceId ? { ...s, qty: s.qty + qty } : s))
      : [...form.services, { serviceId, qty, price: svc.price }];
    setForm({ ...form, services });
  }

  function addDrugLine(drugId: string, qty: number) {
    if (!form || !drugId) return;
    const exists = form.drugs.find((d) => d.drugId === drugId);
    const drugs: VisitDrug[] = exists
      ? form.drugs.map((d) => (d.drugId === drugId ? { ...d, qty: d.qty + qty } : d))
      : [...form.drugs, { drugId, qty, note: "" }];
    setForm({ ...form, drugs });
  }

  function save() {
    if (!form) return;
    if (!form.patientId || !form.doctorId) {
      setError("بیمار و پزشک را انتخاب کنید.");
      return;
    }
    const iso = parseJalaliText(jalaliDate);
    if (!iso) {
      setError("تاریخ شمسی معتبر نیست. مثال: ۱۴۰۵/۰۹/۲۲");
      return;
    }
    add("visits", { ...form, date: iso });

    // کم کردن موجودی داروها
    form.drugs.forEach((line) => {
      const drug = db.drugs.find((d) => d.id === line.drugId);
      if (!drug) return;
      patch("drugs", drug.id, { stock: Math.max(0, drug.stock - line.qty) });
      add("stockMoves", {
        id: uid("sm"),
        drugId: drug.id,
        type: "خروج",
        qty: line.qty,
        date: iso,
        note: "نسخه ویزیت",
      });
    });

    // به‌روزرسانی وضعیت نوبت همان روز
    const appt = db.appointments.find((a) => a.patientId === form.patientId && a.date === iso);
    if (appt) patch("appointments", appt.id, { status: "پایان یافته" });

    setForm(null);
  }

  function makeInvoice(v: Visit) {
    const services = v.services.map((s) => {
      const svc = db.services.find((x) => x.id === s.serviceId);
      return { title: svc?.name ?? "خدمت", qty: s.qty, price: s.price };
    });
    const drugs = v.drugs.map((d) => {
      const drug = db.drugs.find((x) => x.id === d.drugId);
      return { title: drug?.name ?? "دارو", qty: d.qty, price: drug?.price ?? 0 };
    });
    const patient = db.patients.find((p) => p.id === v.patientId);
    const items = [...services, ...drugs];
    if (items.length === 0) {
      alert("این ویزیت خدمت یا دارویی ندارد.");
      return;
    }
    const no = db.invoices.length > 0 ? Math.max(...db.invoices.map((i) => i.no)) + 1 : 1;
    add("invoices", {
      id: uid("iv"),
      no,
      patientId: v.patientId,
      date: isoToday(),
      items,
      doctorId: v.doctorId,
      insuranceId: patient?.insuranceId ?? "",
      supplementalId: "",
      paid: 0,
      status: "بدهکار",
    });
    alert(`فاکتور شماره ${no} برای ${fullName(patient)} در صندوق ثبت شد.`);
  }

  const patientOf = (v: Visit) => db.patients.find((p) => p.id === v.patientId);

  const queue = db.appointments
    .filter((a) => a.date === isoToday() && (a.status === "در انتظار" || a.status === "در حال ویزیت"))
    .sort((a, b) => a.queueNo - b.queueNo);

  // زمینه بیمار برای پزشک: بیمه و آخرین ویزیت
  const formPatient = db.patients.find((p) => p.id === form?.patientId);
  const formInsurance = db.insurances.find((i) => i.id === formPatient?.insuranceId);
  const lastVisit = db.visits
    .filter((v) => v.patientId === form?.patientId)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];

  return (
    <div>
      <PageHeader
        title="ویزیت و پرونده"
        subtitle="ثبت ویزیت، نسخه و خدمات انجام‌شده"
        actions={
          <Button onClick={() => openNew()}>
            <Plus className="h-4 w-4" /> ویزیت جدید
          </Button>
        }
      />

      {queue.length > 0 && (
        <Card className="mb-4 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700">صف انتظار امروز</h2>
            <Badge tone="amber">{faDigits(queue.length)} بیمار</Badge>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {queue.map((a) => {
              const p = db.patients.find((x) => x.id === a.patientId);
              return (
                <li key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {faDigits(a.queueNo)}. {fullName(p)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {db.doctors.find((d) => d.id === a.doctorId)?.name ?? "—"} — {faDigits(a.time)}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => openNew(a.patientId, a.doctorId)}>
                    <Stethoscope className="h-3.5 w-3.5" /> ویزیت
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className="p-4">
        <div className="mb-3">
          <SearchInput value={q} onChange={setQ} placeholder="جست‌وجو با نام بیمار یا تشخیص" className="max-w-sm" />
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="ویزیتی پیدا نشد" text="اولین ویزیت را ثبت کنید." />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>بیمار</TH>
                <TH>پزشک</TH>
                <TH>تاریخ</TH>
                <TH>تشخیص</TH>
                <TH>خدمات</TH>
                <TH>وضعیت</TH>
                <TH>عملیات</TH>
              </tr>
            </thead>
            <tbody>
              {visible.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/60">
                  <TD className="font-medium text-slate-800">{fullName(patientOf(v))}</TD>
                  <TD className="text-slate-500">{db.doctors.find((d) => d.id === v.doctorId)?.name ?? "—"}</TD>
                  <TD className="text-slate-500">{fmtDate(v.date)}</TD>
                  <TD className="max-w-[180px] truncate text-slate-600">{v.diagnosis || "—"}</TD>
                  <TD>
                    <div className="flex flex-wrap gap-1">
                      <Badge tone="blue">{faDigits(v.services.length)} خدمت</Badge>
                      <Badge tone="violet">{faDigits(v.drugs.length)} دارو</Badge>
                    </div>
                  </TD>
                  <TD>
                    <StatusBadge status={v.status} />
                  </TD>
                  <TD>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setViewing(v)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => makeInvoice(v)}>
                        <ReceiptText className="h-3.5 w-3.5" /> فاکتور
                      </Button>
                    </div>
                  </TD>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {filtered.length > shown && (
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              نمایش {faDigits(visible.length)} از {faDigits(filtered.length)} ویزیت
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
        title="ثبت ویزیت جدید"
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setForm(null)}>
              انصراف
            </Button>
            <Button onClick={save}>ذخیره ویزیت</Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="بیمار *">
                <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                  {db.patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {fullName(p)} — {p.code}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="پزشک *">
                <Select value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
                  {db.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="تاریخ (شمسی)">
                <Input value={jalaliDate} onChange={(e) => setJalaliDate(e.target.value)} />
              </Field>
            </div>

            {formPatient && (
              <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-brand-900">{fullName(formPatient)}</p>
                  {formInsurance ? (
                    <Badge tone="blue">
                      {formInsurance.name} — سهم {faDigits(formInsurance.share)}٪
                    </Badge>
                  ) : (
                    <Badge tone="slate">بدون بیمه</Badge>
                  )}
                </div>
                {lastVisit ? (
                  <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                    <p>
                      <span className="text-slate-400">آخرین ویزیت: </span>
                      {fmtDate(lastVisit.date)} — {db.doctors.find((d) => d.id === lastVisit.doctorId)?.name ?? "—"}
                    </p>
                    <p>
                      <span className="text-slate-400">تشخیص: </span>
                      {lastVisit.diagnosis || "—"}
                    </p>
                    {lastVisit.drugs.length > 0 && (
                      <p>
                        <span className="text-slate-400">داروها: </span>
                        {lastVisit.drugs
                          .map((d) => `${db.drugs.find((x) => x.id === d.drugId)?.name ?? ""} (${faDigits(d.qty)})`)
                          .join("، ")}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-slate-400">این بیمار ویزیت قبلی ندارد.</p>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="شرح شکایت">
                <Input value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} />
              </Field>
              <Field label="تشخیص">
                <Input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
              </Field>
            </div>

            <Field label="توضیحات و توصیه">
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>

            <div className="rounded-xl border border-slate-100 p-3">
              <h4 className="mb-2 text-xs font-bold text-slate-700">خدمات انجام‌شده</h4>
              <div className="flex flex-wrap gap-2">
                <Select
                  className="max-w-xs"
                  defaultValue=""
                  onChange={(e) => {
                    addServiceLine(e.target.value, 1);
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
              </div>
              {form.services.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {form.services.map((s) => {
                    const svc = db.services.find((x) => x.id === s.serviceId);
                    return (
                      <li key={s.serviceId} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                        <span className="text-slate-700">{svc?.name}</span>
                        <span className="flex items-center gap-2">
                          <Input
                            type="number"
                            className="w-16 py-1 text-center"
                            value={s.qty}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                services: form.services.map((x) =>
                                  x.serviceId === s.serviceId ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x
                                ),
                              })
                            }
                          />
                          <span className="w-24 text-left text-slate-500">{faNum(s.price * s.qty)}</span>
                          <button
                            onClick={() => setForm({ ...form, services: form.services.filter((x) => x.serviceId !== s.serviceId) })}
                            className="text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-100 p-3">
              <h4 className="mb-2 text-xs font-bold text-slate-700">داروهای تجویزی</h4>
              <Select
                className="max-w-xs"
                defaultValue=""
                onChange={(e) => {
                  addDrugLine(e.target.value, 1);
                  e.target.value = "";
                }}
              >
                <option value="">افزودن دارو...</option>
                {db.drugs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — موجودی {d.stock}
                  </option>
                ))}
              </Select>
              {form.drugs.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {form.drugs.map((d) => {
                    const drug = db.drugs.find((x) => x.id === d.drugId);
                    return (
                      <li key={d.drugId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                        <span className="text-slate-700">{drug?.name}</span>
                        <span className="flex items-center gap-2">
                          <Input
                            type="number"
                            className="w-16 py-1 text-center"
                            value={d.qty}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                drugs: form.drugs.map((x) =>
                                  x.drugId === d.drugId ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x
                                ),
                              })
                            }
                          />
                          <Input
                            className="w-40 py-1"
                            placeholder="دستور مصرف"
                            value={d.note}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                drugs: form.drugs.map((x) => (x.drugId === d.drugId ? { ...x, note: e.target.value } : x)),
                              })
                            }
                          />
                          <button
                            onClick={() => setForm({ ...form, drugs: form.drugs.filter((x) => x.drugId !== d.drugId) })}
                            className="text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}
          </div>
        )}
      </Modal>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title="نسخه و خلاصه ویزیت" wide>
        {viewing && (
          <div id="prescription" className="space-y-4">
            <div className="flex items-start justify-between border-b border-dashed border-slate-200 pb-3">
              <div>
                <p className="text-sm font-bold text-slate-800">{db.settings.clinicName}</p>
                <p className="text-[11px] text-slate-500">{db.settings.address}</p>
                <p className="text-[11px] text-slate-500" dir="ltr">
                  {db.settings.phone}
                </p>
              </div>
              <div className="text-left text-[11px] text-slate-500">
                <p>تاریخ: {fmtDate(viewing.date)}</p>
                <p>بیمار: {fullName(patientOf(viewing))}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <p>
                <span className="text-slate-400">پزشک: </span>
                {db.doctors.find((d) => d.id === viewing.doctorId)?.name}
              </p>
              <p>
                <span className="text-slate-400">شکایت: </span>
                {viewing.complaint || "—"}
              </p>
              <p className="col-span-2">
                <span className="text-slate-400">تشخیص: </span>
                {viewing.diagnosis || "—"}
              </p>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-700">داروها</h4>
              {viewing.drugs.length === 0 ? (
                <p className="text-xs text-slate-400">دارویی تجویز نشده.</p>
              ) : (
                <Table className="min-w-0">
                  <thead>
                    <tr>
                      <TH>دارو</TH>
                      <TH>تعداد</TH>
                      <TH>دستور مصرف</TH>
                    </tr>
                  </thead>
                  <tbody>
                    {viewing.drugs.map((d) => (
                      <tr key={d.drugId}>
                        <TD>{db.drugs.find((x) => x.id === d.drugId)?.name}</TD>
                        <TD>{faDigits(d.qty)}</TD>
                        <TD className="text-slate-500">{d.note || "—"}</TD>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-700">خدمات</h4>
              {viewing.services.length === 0 ? (
                <p className="text-xs text-slate-400">خدمتی ثبت نشده.</p>
              ) : (
                <ul className="space-y-1 text-xs text-slate-600">
                  {viewing.services.map((s) => (
                    <li key={s.serviceId} className="flex justify-between">
                      <span>
                        {db.services.find((x) => x.id === s.serviceId)?.name} × {faDigits(s.qty)}
                      </span>
                      <span>{faNum(s.qty * s.price)} تومان</span>
                    </li>
                  ))}
                  <li className="flex justify-between border-t border-slate-100 pt-1 font-semibold">
                    <span>جمع</span>
                    <span>{faNum(itemsTotal(viewing.services))} تومان</span>
                  </li>
                </ul>
              )}
            </div>

            {viewing.notes && <p className="rounded-xl bg-brand-50/60 p-3 text-xs text-brand-900">توصیه: {viewing.notes}</p>}

            <div className="flex justify-end gap-2 no-print">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> چاپ نسخه
              </Button>
              <Button onClick={() => setViewing(null)}>بستن</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
