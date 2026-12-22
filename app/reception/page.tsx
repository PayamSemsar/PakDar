"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Play, CheckCheck, XCircle, UserPlus, Clock, ShieldCheck, Printer } from "lucide-react";
import { useData } from "@/lib/store";
import type { Appointment, Patient } from "@/lib/types";
import { Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, StatCard, StatusBadge, Table, TD, TH, Tabs } from "@/components/ui";
import { faDigits, fmtDate, isoToday, parseJalaliText, todayJalali } from "@/lib/date";
import { fullName } from "@/lib/helpers";
import { uid } from "@/lib/id";
import InsuranceInquiry from "@/components/InsuranceInquiry";
import { AppointmentTicket, TicketForPrint } from "@/components/Ticket";

export default function ReceptionPage() {
  const { db, add, patch, remove } = useData();
  const [tab, setTab] = useState("today");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Appointment | null>(null);
  const [jalaliDate, setJalaliDate] = useState("");
  const [quickPatient, setQuickPatient] = useState<{ firstName: string; lastName: string; phone: string } | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [ticketFor, setTicketFor] = useState<Appointment | null>(null);
  const [error, setError] = useState("");

  const today = isoToday();
  const todayCount = db.appointments.filter((a) => a.date === today).length;
  const waitingCount = db.appointments.filter((a) => a.date === today && a.status === "در انتظار").length;
  const doneCount = db.appointments.filter((a) => a.date === today && a.status === "پایان یافته").length;
  const canceledCount = db.appointments.filter((a) => a.date === today && a.status === "لغو شده").length;

  const list = useMemo(() => {
    const base =
      tab === "today"
        ? db.appointments.filter((a) => a.date === today)
        : tab === "upcoming"
        ? db.appointments.filter((a) => a.date > today)
        : db.appointments.filter((a) => a.date < today);
    const s = q.trim();
    const filtered = s
      ? base.filter((a) => {
          const p = db.patients.find((x) => x.id === a.patientId);
          return [fullName(p), p?.phone ?? ""].join(" ").includes(s);
        })
      : base;
    return [...filtered].sort((a, b) => (a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date)));
  }, [db.appointments, db.patients, tab, q, today]);

  function openNew() {
    const j = todayJalali();
    setJalaliDate(`${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
    setQuickPatient(null);
    setError("");
    setForm({
      id: uid("ap"),
      patientId: db.patients[0]?.id ?? "",
      doctorId: db.doctors[0]?.id ?? "",
      date: today,
      time: "09:00",
      queueNo: db.appointments.filter((a) => a.date === today).length + 1,
      status: "در انتظار",
      note: "",
    });
  }

  function save() {
    if (!form) return;
    const iso = parseJalaliText(jalaliDate);
    if (!iso) {
      setError("تاریخ شمسی را به شکل ۱۴۰۵/۰۹/۲۲ بنویسید.");
      return;
    }
    let patientId = form.patientId;

    if (quickPatient && quickPatient.firstName.trim() && quickPatient.lastName.trim()) {
      const code = String(Math.max(1000, ...db.patients.map((p) => Number(p.code) || 0)) + 1);
      const newPatient: Patient = {
        id: uid("p"),
        code,
        firstName: quickPatient.firstName,
        lastName: quickPatient.lastName,
        nationalId: "",
        phone: quickPatient.phone,
        gender: "مرد",
        birthDate: "",
        insuranceId: "",
        address: "",
        notes: "",
        createdAt: today,
      };
      add("patients", newPatient);
      patientId = newPatient.id;
    }

    if (!patientId) {
      setError("بیمار را انتخاب کنید یا بیمار جدید ثبت کنید.");
      return;
    }

    const created: Appointment = {
      ...form,
      patientId,
      date: iso,
      queueNo: form.queueNo || list.length + 1,
    };
    add("appointments", created);
    setForm(null);
    setTicketFor(created);
  }

  const statusAction = (a: Appointment, status: Appointment["status"]) => patch("appointments", a.id, { status });

  return (
    <div>
      <PageHeader
        title="پذیرش و نوبت‌دهی"
        subtitle={`امروز ${fmtDate(today)}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setInquiryOpen(true)}>
              <ShieldCheck className="h-4 w-4" /> استعلام بیمه
            </Button>
            <Button onClick={openNew}>
              <CalendarPlus className="h-4 w-4" /> نوبت جدید
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="نوبت‌های امروز" value={faDigits(todayCount)} icon={<CalendarPlus className="h-5 w-5" />} />
        <StatCard label="در انتظار" value={faDigits(waitingCount)} icon={<Clock className="h-5 w-5" />} tone="amber" />
        <StatCard label="ویزیت‌شده" value={faDigits(doneCount)} icon={<CheckCheck className="h-5 w-5" />} tone="green" />
        <StatCard label="لغو‌شده" value={faDigits(canceledCount)} icon={<XCircle className="h-5 w-5" />} tone="rose" />
      </div>

      <Card className="p-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: "today", label: "امروز", count: todayCount },
            { key: "upcoming", label: "نوبت‌های آینده" },
            { key: "past", label: "نوبت‌های گذشته" },
          ]}
        />
        <div className="mb-3">
          <SearchInput value={q} onChange={setQ} placeholder="جست‌وجوی بیمار" className="max-w-sm" />
        </div>

        {list.length === 0 ? (
          <EmptyState title="نوبتی پیدا نشد" text="با دکمه «نوبت جدید» اولین نوبت را ثبت کنید." />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>شماره صف</TH>
                <TH>بیمار</TH>
                <TH>پزشک</TH>
                <TH>تاریخ</TH>
                <TH>ساعت</TH>
                <TH>وضعیت</TH>
                <TH>عملیات</TH>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const p = db.patients.find((x) => x.id === a.patientId);
                const d = db.doctors.find((x) => x.id === a.doctorId);
                return (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <TD className="font-bold text-brand-700">{faDigits(a.queueNo)}</TD>
                    <TD>
                      <p className="font-medium text-slate-800">{fullName(p)}</p>
                      <p className="text-[11px] text-slate-400" dir="ltr">
                        {faDigits(p?.phone ?? "")}
                      </p>
                    </TD>
                    <TD className="text-slate-500">{d?.name ?? "—"}</TD>
                    <TD className="text-slate-500">{fmtDate(a.date)}</TD>
                    <TD className="text-slate-500">{faDigits(a.time)}</TD>
                    <TD>
                      <StatusBadge status={a.status} />
                    </TD>
                    <TD>
                      <div className="flex flex-wrap items-center gap-1">
                        {a.status !== "لغو شده" && (
                          <Button size="sm" variant="ghost" onClick={() => setTicketFor(a)}>
                            <Printer className="h-3.5 w-3.5" /> نوبت
                          </Button>
                        )}
                        {a.status === "در انتظار" && (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => statusAction(a, "در حال ویزیت")}>
                              <Play className="h-3.5 w-3.5" /> فراخوان
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => statusAction(a, "لغو شده")}>
                              لغو
                            </Button>
                          </>
                        )}
                        {a.status === "در حال ویزیت" && (
                          <Button size="sm" variant="success" onClick={() => statusAction(a, "پایان یافته")}>
                            <CheckCheck className="h-3.5 w-3.5" /> پایان
                          </Button>
                        )}
                        {(a.status === "پایان یافته" || a.status === "لغو شده") && (
                          <Button size="sm" variant="ghost" onClick={() => remove("appointments", a.id)}>
                            حذف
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
        title="ثبت نوبت جدید"
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setForm(null)}>
              انصراف
            </Button>
            <Button onClick={save}>ثبت نوبت</Button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="بیمار" className="sm:col-span-2">
              <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                <option value="">— انتخاب بیمار —</option>
                {db.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)} — {p.code}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="sm:col-span-2 rounded-xl border border-dashed border-brand-200 bg-brand-50/40 p-3">
              <button
                type="button"
                onClick={() =>
                  setQuickPatient(quickPatient ? null : { firstName: "", lastName: "", phone: "" })
                }
                className="flex items-center gap-1.5 text-xs font-medium text-brand-700"
              >
                <UserPlus className="h-4 w-4" />
                {quickPatient ? "بستن فرم بیمار جدید" : "بیمار جدید است؟ ثبت سریع"}
              </button>
              {quickPatient && (
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <Input placeholder="نام" value={quickPatient.firstName} onChange={(e) => setQuickPatient({ ...quickPatient, firstName: e.target.value })} />
                  <Input placeholder="نام خانوادگی" value={quickPatient.lastName} onChange={(e) => setQuickPatient({ ...quickPatient, lastName: e.target.value })} />
                  <Input placeholder="تلفن" value={quickPatient.phone} onChange={(e) => setQuickPatient({ ...quickPatient, phone: e.target.value })} dir="ltr" />
                </div>
              )}
            </div>

            <Field label="پزشک">
              <Select value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
                {db.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="شماره صف">
              <Input
                type="number"
                value={form.queueNo}
                onChange={(e) => setForm({ ...form, queueNo: Number(e.target.value) })}
              />
            </Field>
            <Field label="تاریخ (شمسی)" hint="مثال: ۱۴۰۵/۰۹/۲۲">
              <Input value={jalaliDate} onChange={(e) => setJalaliDate(e.target.value)} />
            </Field>
            <Field label="ساعت">
              <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} dir="ltr" />
            </Field>
            <Field label="توضیح" className="sm:col-span-2">
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="مثلاً: کنترل فشار خون" />
            </Field>
            {error && <p className="text-xs text-rose-600 sm:col-span-2">{error}</p>}
            <p className="text-[11px] text-slate-400 sm:col-span-2">
              پس از ثبت، نوبت در صف امروز یا آینده نمایش داده می‌شود.
            </p>
          </div>
        )}
      </Modal>

      <InsuranceInquiry open={inquiryOpen} onClose={() => setInquiryOpen(false)} />

      <Modal
        open={!!ticketFor}
        onClose={() => setTicketFor(null)}
        title="چاپ فیش نوبت"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTicketFor(null)}>
              بستن
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> چاپ نوبت
            </Button>
          </>
        }
      >
        {ticketFor && (
          <div className="space-y-2">
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2">
              <AppointmentTicket appointment={ticketFor} />
            </div>
            <p className="text-[11px] text-slate-400">
              عرض کاغذ از تنظیمات پایه خوانده می‌شود. اگر پرینتر ۵۸ میلی‌متری است، همان را انتخاب کنید.
            </p>
            <TicketForPrint appointment={ticketFor} />
          </div>
        )}
      </Modal>
    </div>
  );
}
