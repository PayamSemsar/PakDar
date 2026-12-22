"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RefreshCw,
  UserRound,
  Syringe,
  Layers,
  Plus,
  Trash2,
  CheckCircle2,
  ReceiptText,
  Stethoscope,
  ClipboardList,
  ShieldCheck,
  Search,
} from "lucide-react";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, Field, Input, StatusBadge, Tabs } from "@/components/ui";
import { faDigits, faNum, fmtDate, isoToday } from "@/lib/date";
import { fullName, itemsTotal, insuranceAmount } from "@/lib/helpers";
import { uid } from "@/lib/id";
import type { Visit } from "@/lib/types";

type Mode = "patient" | "injection" | "both";

export default function HomePage() {
  const { db, ready, refresh, add, patch, remove } = useData();
  const { user } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("both");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nationalId, setNationalId] = useState("");
  const [summaryId, setSummaryId] = useState("");

  const today = isoToday();

  const patientItems = useMemo(
    () => db.visits.filter((v) => v.date === today && v.status !== "پایان یافته"),
    [db.visits, today]
  );

  const injectionItems = useMemo(
    () =>
      db.visits.filter(
        (v) =>
          v.date === today &&
          v.status === "پایان یافته" &&
          !db.invoices.some((i) => i.patientId === v.patientId && i.date === today)
      ),
    [db.visits, db.invoices, today]
  );

  const items = useMemo(() => {
    if (mode === "patient") return patientItems;
    if (mode === "injection") return injectionItems;
    const seen = new Set<string>();
    return [...patientItems, ...injectionItems].filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }, [mode, patientItems, injectionItems]);

  const selected = items.find((v) => v.id === selectedId) ?? items[0] ?? null;

  // نمایه‌های جست‌وجو یک بار ساخته می‌شوند؛ هر ردیف فهرست دوباره کل آرایه را نمی‌گردد.
  const patientById = useMemo(() => new Map(db.patients.map((p) => [p.id, p])), [db.patients]);
  const serviceById = useMemo(() => new Map(db.services.map((s) => [s.id, s])), [db.services]);
  const drugById = useMemo(() => new Map(db.drugs.map((d) => [d.id, d])), [db.drugs]);
  const doctorById = useMemo(() => new Map(db.doctors.map((d) => [d.id, d])), [db.doctors]);

  const visitType = (v: Visit) => {
    if (v.services.length === 0) return "ویزیت عمومی";
    return v.services.map((s) => serviceById.get(s.serviceId)?.name ?? "خدمت").join("، ");
  };

  const visitPrice = (v: Visit) =>
    itemsTotal(v.services) + v.drugs.reduce((s, d) => s + d.qty * (drugById.get(d.drugId)?.price ?? 0), 0);

  function confirmDoctor(v: Visit) {
    patch("visits", v.id, { status: "پایان یافته" });
  }

  function finalizePrice(v: Visit) {
    const services = v.services.map((s) => {
      const svc = db.services.find((x) => x.id === s.serviceId);
      return { title: svc?.name ?? "خدمت", qty: s.qty, price: s.price };
    });
    const drugs = v.drugs.map((d) => {
      const drug = db.drugs.find((x) => x.id === d.drugId);
      return { title: drug?.name ?? "دارو", qty: d.qty, price: drug?.price ?? 0 };
    });
    const itemsAll = [...services, ...drugs];
    if (itemsAll.length === 0) {
      alert("این مورد خدمت یا دارویی ندارد.");
      return;
    }
    const patient = db.patients.find((p) => p.id === v.patientId);
    const no = db.invoices.length > 0 ? Math.max(...db.invoices.map((i) => i.no)) + 1 : 1;
    add("invoices", {
      id: uid("iv"),
      no,
      patientId: v.patientId,
      date: isoToday(),
      items: itemsAll,
      doctorId: v.doctorId,
      insuranceId: patient?.insuranceId ?? "",
      supplementalId: "",
      paid: 0,
      status: "بدهکار",
    });
    alert(`قیمت قطعی شد. فاکتور شماره ${no} ثبت شد.`);
  }

  function removeItem(v: Visit) {
    if (confirm("این مورد حذف شود؟")) remove("visits", v.id);
  }

  const summaryPatient = db.patients.find((p) => p.id === summaryId);
  const summaryVisits = summaryPatient ? db.visits.filter((v) => v.patientId === summaryPatient.id) : [];
  const todayVisitsForSummary = summaryPatient ? summaryVisits.filter((v) => v.date === today) : [];

  const adminTodayVisits = db.visits.filter((v) => v.date === today);
  const adminDone = adminTodayVisits.filter((v) => v.status === "پایان یافته").length;
  const adminPatientsSeen = new Set(adminTodayVisits.map((v) => v.patientId)).size;
  const adminTasks = db.appointments.filter((a) => a.date === today).length;
  const adminPaid = db.invoices.filter((i) => i.date === today && i.status !== "باطل").reduce((s, i) => s + i.paid, 0);
  const adminInsurance = db.invoices
    .filter((i) => i.date === today && i.status !== "باطل")
    .reduce((s, i) => s + insuranceAmount(i, db.insurances), 0);

  if (!ready) {
    return <div className="py-20 text-center text-sm text-slate-400">در حال بارگذاری...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">صف کار درمانگاه</h1>
          <p className="text-xs text-slate-500">موارد در جریان امروز — {fmtDate(today)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => refresh()}>
            <RefreshCw className="h-3.5 w-3.5" /> تازه‌سازی
          </Button>
        </div>
      </div>

      <Tabs
        value={mode}
        onChange={(v) => setMode(v as Mode)}
        items={[
          { key: "patient", label: "بیمار", count: patientItems.length },
          { key: "injection", label: "تزریقات و خدمات", count: injectionItems.length },
          { key: "both", label: "هر دو", count: patientItems.length + injectionItems.length },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-3 lg:col-span-2">
          {items.length === 0 ? (
            <EmptyState title="موردی در جریان نیست" text="با دکمه‌های پایین مورد جدید ثبت کنید." />
          ) : (
            <ul className="space-y-2">
              {items.map((v) => {
                const p = patientById.get(v.patientId);
                const active = selected?.id === v.id;
                return (
                  <li key={v.id}>
                    <button
                      onClick={() => setSelectedId(v.id)}
                      className={
                        "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-right transition " +
                        (active ? "border-brand-300 bg-brand-50" : "border-slate-100 bg-white hover:bg-slate-50")
                      }
                    >
                      <div className="flex items-center gap-2">
                        <div className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
                          <UserRound className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{fullName(p)}</p>
                          <p className="text-[11px] text-slate-500">{visitType(v)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-600">{faNum(visitPrice(v))} تومان</span>
                        <StatusBadge status={v.status} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 text-sm font-bold text-slate-700">جزئیات</h2>
          {!selected ? (
            <p className="text-xs text-slate-400">یک مورد را انتخاب کنید.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">{fullName(patientById.get(selected.patientId))}</p>
                <p className="mt-1 text-slate-500">نوع: {visitType(selected)}</p>
                <p className="mt-1 text-slate-500">پزشک: {doctorById.get(selected.doctorId)?.name ?? "—"}</p>
                <p className="mt-1 text-slate-500">قیمت: {faNum(visitPrice(selected))} تومان</p>
              </div>

              {selected.services.length > 0 && (
                <div>
                  <p className="mb-1 font-semibold text-slate-700">خدمات</p>
                  <ul className="space-y-1">
                    {selected.services.map((s) => (
                      <li key={s.serviceId} className="flex justify-between rounded-lg bg-slate-50 px-2 py-1">
                        <span>{serviceById.get(s.serviceId)?.name ?? "خدمت"}</span>
                        <span>{faDigits(s.qty)} × {faNum(s.price)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.drugs.length > 0 && (
                <div>
                  <p className="mb-1 font-semibold text-slate-700">داروها</p>
                  <ul className="space-y-1">
                    {selected.drugs.map((d) => (
                      <li key={d.drugId} className="flex justify-between rounded-lg bg-slate-50 px-2 py-1">
                        <span>{drugById.get(d.drugId)?.name ?? "دارو"}</span>
                        <span>{faDigits(d.qty)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                {selected.status !== "پایان یافته" && (
                  <Button size="sm" variant="secondary" onClick={() => confirmDoctor(selected)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> تأیید دکتر
                  </Button>
                )}
                {!db.invoices.some((i) => i.patientId === selected.patientId && i.date === today) && (
                  <Button size="sm" onClick={() => finalizePrice(selected)}>
                    <ReceiptText className="h-3.5 w-3.5" /> قطعی کردن قیمت
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => removeItem(selected)}>
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" /> حذف
                </Button>
                <Button size="sm" variant="ghost" onClick={() => router.push("/visits")}>
                  <Stethoscope className="h-3.5 w-3.5" /> ویرایش
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-bold text-slate-700">خلاصه با کد ملی</h2>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="کد ملی" className="w-56">
            <Input value={nationalId} onChange={(e) => setNationalId(e.target.value)} placeholder="کد ملی" />
          </Field>
          <Button
            size="sm"
            onClick={() => {
              const p = db.patients.find((x) => x.nationalId.trim() === nationalId.trim());
              setSummaryId(p?.id ?? "");
              if (!p) alert("بیماری با این کد ملی پیدا نشد.");
            }}
          >
            <Search className="h-3.5 w-3.5" /> جست‌وجو
          </Button>
        </div>
        {summaryPatient && (
          <div className="mt-3 space-y-2">
            <div className="rounded-xl bg-slate-50 p-3 text-xs">
              <p className="font-semibold text-slate-800">{fullName(summaryPatient)}</p>
              <p className="mt-1 text-slate-500">
                امروز {faDigits(todayVisitsForSummary.length)} بار ویزیت شده — در کل {faDigits(summaryVisits.length)} ویزیت
              </p>
            </div>
            {summaryVisits.length === 0 ? (
              <p className="text-xs text-slate-400">ویزیتی ثبت نشده.</p>
            ) : (
              <ul className="space-y-1.5">
                {summaryVisits
                  .slice()
                  .sort((a, b) => (a.date < b.date ? 1 : -1))
                  .map((v) => (
                    <li key={v.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                      <span className="text-slate-700">{fmtDate(v.date)} — {doctorById.get(v.doctorId)?.name ?? "—"}</span>
                      <span className="text-slate-500">{v.diagnosis || "بدون تشخیص"}</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-bold text-slate-700">ثبت مورد جدید</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => router.push("/visits")}>
            <Stethoscope className="h-3.5 w-3.5" /> ویزیت جدید
          </Button>
          <Button size="sm" variant="secondary" onClick={() => router.push("/visits")}>
            <Syringe className="h-3.5 w-3.5" /> تزریقات جدید
          </Button>
          <Button size="sm" variant="secondary" onClick={() => router.push("/services")}>
            <Plus className="h-3.5 w-3.5" /> خدمات جدید
          </Button>
          <Button size="sm" variant="secondary" onClick={() => router.push("/services")}>
            <Layers className="h-3.5 w-3.5" /> پانسمان
          </Button>
          <Button size="sm" variant="secondary" onClick={() => router.push("/services")}>
            <ShieldCheck className="h-3.5 w-3.5" /> ثبت بیمه
          </Button>
          <Button size="sm" variant="secondary" onClick={() => router.push("/reception")}>
            <ClipboardList className="h-3.5 w-3.5" /> پذیرش
          </Button>
        </div>
      </Card>

      {user?.role === "admin" && (
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-bold text-slate-700">داشبورد ادمین — امروز</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-[11px] text-slate-500">انجام‌شده</p>
              <p className="mt-1 text-lg font-bold text-slate-800">{faDigits(adminDone)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-[11px] text-slate-500">بیماران دیده‌شده</p>
              <p className="mt-1 text-lg font-bold text-slate-800">{faDigits(adminPatientsSeen)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-[11px] text-slate-500">تعداد کارها</p>
              <p className="mt-1 text-lg font-bold text-slate-800">{faDigits(adminTasks)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-[11px] text-slate-500">مبلغ دریافتی</p>
              <p className="mt-1 text-lg font-bold text-slate-800">{faNum(adminPaid)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-[11px] text-slate-500">سهم بیمه</p>
              <p className="mt-1 text-lg font-bold text-slate-800">{faNum(adminInsurance)}</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}