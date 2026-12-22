"use client";

import { useMemo, useState } from "react";
import { BarChart3, TrendingUp, Users, Wallet, Pill } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useData } from "@/lib/store";
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, StatCard, Table, TD, TH, Tabs } from "@/components/ui";
import { addDaysIso, faDigits, faNum, fmtDate, isoFromJalali, isoToday, parseJalaliText, shortDate, todayJalali } from "@/lib/date";
import { fullName, insuranceAmount, invoiceDue, invoiceTotal, remaining, supplementAmount } from "@/lib/helpers";

export default function ReportsPage() {
  const { db } = useData();
  const j = todayJalali();
  const [from, setFrom] = useState(() => {
    const g = isoFromJalali(j.jy, j.jm, j.jd);
    return fmtDate(addDaysIso(g, -30));
  });
  const [to, setTo] = useState(() => fmtDate(isoToday()));
  const [tab, setTab] = useState("revenue");

  const range = useMemo(() => {
    const f = parseJalaliText(from);
    const t = parseJalaliText(to);
    if (!f || !t) return null;
    return f <= t ? { from: f, to: t } : { from: t, to: f };
  }, [from, to]);

  const invoices = useMemo(
    () => (range ? db.invoices.filter((i) => i.date >= range.from && i.date <= range.to && i.status !== "باطل") : []),
    [db.invoices, range]
  );

  const visits = useMemo(
    () => (range ? db.visits.filter((v) => v.date >= range.from && v.date <= range.to) : []),
    [db.visits, range]
  );

  const totalBilled = invoices.reduce((s, i) => s + invoiceTotal(i), 0);
  const totalInsurance = invoices.reduce(
    (s, i) => s + insuranceAmount(i, db.insurances) + supplementAmount(i, db.insurances),
    0
  );
  const totalPaid = invoices.reduce((s, i) => s + i.paid, 0);
  const totalDebt = invoices.reduce((s, i) => s + remaining(i, db.insurances), 0);

  const byDay = useMemo(() => {
    if (!range) return [];
    const map = new Map<string, number>();
    invoices.forEach((i) => map.set(i.date, (map.get(i.date) ?? 0) + i.paid));
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([d, v]) => ({ day: shortDate(d), دریافتی: v }));
  }, [invoices, range]);

  const byGroup = useMemo(() => {
    const map = new Map<string, number>();
    invoices.forEach((i) =>
      i.items.forEach((it) => {
        const svc = db.services.find((s) => it.title.startsWith(s.name));
        const key = svc ? svc.group : "سایر";
        map.set(key, (map.get(key) ?? 0) + it.qty * it.price);
      })
    );
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [invoices, db.services]);

  const byInsurance = useMemo(() => {
    const map = new Map<string, { count: number; total: number; share: number }>();
    invoices.forEach((i) => {
      const name = db.insurances.find((x) => x.id === i.insuranceId)?.name ?? "بدون بیمه";
      const cur = map.get(name) ?? { count: 0, total: 0, share: 0 };
      map.set(name, {
        count: cur.count + 1,
        total: cur.total + invoiceTotal(i),
        share: cur.share + insuranceAmount(i, db.insurances) + supplementAmount(i, db.insurances),
      });
    });
    return Array.from(map.entries());
  }, [invoices, db.insurances]);

  const debtors = useMemo(() => {
    const map = new Map<string, number>();
    db.invoices
      .filter((i) => i.status !== "باطل")
      .forEach((i) => map.set(i.patientId, (map.get(i.patientId) ?? 0) + remaining(i, db.insurances)));
    return Array.from(map.entries())
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [db.invoices, db.insurances]);

  return (
    <div>
      <PageHeader title="گزارش‌ها" subtitle="گزارش درآمد، بیمه، بدهکاران و گردش دارو" />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="از تاریخ (شمسی)" className="w-40">
            <Input value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="تا تاریخ (شمسی)" className="w-40">
            <Input value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex gap-2 pb-0.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFrom(fmtDate(isoToday()));
                setTo(fmtDate(isoToday()));
              }}
            >
              امروز
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFrom(fmtDate(addDaysIso(isoToday(), -7)));
                setTo(fmtDate(isoToday()));
              }}
            >
              ۷ روز
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFrom(fmtDate(addDaysIso(isoToday(), -30)));
                setTo(fmtDate(isoToday()));
              }}
            >
              ۳۰ روز
            </Button>
          </div>
          {!range && <p className="text-xs text-rose-600">تاریخ‌ها معتبر نیستند. مثال: ۱۴۰۵/۰۹/۲۲</p>}
          {range && (
            <p className="mr-auto text-xs text-slate-400">
              بازه: {fmtDate(range.from)} تا {fmtDate(range.to)}
            </p>
          )}
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="جمع صورت‌حساب" value={faNum(totalBilled)} hint="تومان" icon={<BarChart3 className="h-5 w-5" />} />
        <StatCard label="دریافتی" value={faNum(totalPaid)} hint="تومان" icon={<Wallet className="h-5 w-5" />} tone="green" />
        <StatCard label="سهم بیمه" value={faNum(totalInsurance)} hint="تومان" icon={<TrendingUp className="h-5 w-5" />} tone="violet" />
        <StatCard label="مانده مطالبات" value={faNum(totalDebt)} hint="تومان" icon={<Users className="h-5 w-5" />} tone="rose" />
      </div>

      <Card className="p-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: "revenue", label: "درآمد روزانه" },
            { key: "groups", label: "درآمد به تفکیک خدمات" },
            { key: "insurance", label: "گزارش بیمه" },
            { key: "debtors", label: "بیماران بدهکار", count: debtors.length },
            { key: "invoices", label: "لیست فاکتورها", count: invoices.length },
            { key: "visits", label: "ویزیت‌ها", count: visits.length },
          ]}
        />

        {tab === "revenue" && (
          <div className="h-72" dir="ltr">
            {byDay.length === 0 ? (
              <EmptyState title="در این بازه دریافتی ثبت نشده" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDay}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => faNum(Number(v) / 1000) + "K"} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip formatter={(v: number) => faNum(v) + " تومان"} contentStyle={{ borderRadius: 12, fontSize: 12, fontFamily: "inherit" }} />
                  <Bar dataKey="دریافتی" fill="#1d66f0" radius={[8, 8, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        )}

        {tab === "groups" && (
          <Table>
            <thead>
              <tr>
                <TH>گروه خدمت</TH>
                <TH>مبلغ</TH>
                <TH>سهم</TH>
              </tr>
            </thead>
            <tbody>
              {byGroup.map(([g, v]) => (
                <tr key={g}>
                  <TD className="font-medium text-slate-800">{g}</TD>
                  <TD>{faNum(v)} تومان</TD>
                  <TD>
                    <Badge tone="blue">{faDigits(totalBilled ? Math.round((v / totalBilled) * 100) : 0)}٪</Badge>
                  </TD>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {tab === "insurance" && (
          <Table>
            <thead>
              <tr>
                <TH>بیمه</TH>
                <TH>تعداد فاکتور</TH>
                <TH>مبلغ کل</TH>
                <TH>سهم بیمه</TH>
                <TH>سهم بیمار</TH>
              </tr>
            </thead>
            <tbody>
              {byInsurance.map(([name, v]) => (
                <tr key={name}>
                  <TD className="font-medium text-slate-800">{name}</TD>
                  <TD>{faDigits(v.count)}</TD>
                  <TD>{faNum(v.total)}</TD>
                  <TD className="text-brand-700">{faNum(v.share)}</TD>
                  <TD>{faNum(v.total - v.share)}</TD>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {tab === "debtors" && (
          <>
            {debtors.length === 0 ? (
              <EmptyState title="بدهکاری وجود ندارد" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <TH>بیمار</TH>
                    <TH>تلفن</TH>
                    <TH>مانده بدهی</TH>
                  </tr>
                </thead>
                <tbody>
                  {debtors.map(([id, amount]) => {
                    const p = db.patients.find((x) => x.id === id);
                    return (
                      <tr key={id}>
                        <TD className="font-medium text-slate-800">{fullName(p)}</TD>
                        <TD className="text-slate-500" dir="ltr">
                          {faDigits(p?.phone ?? "")}
                        </TD>
                        <TD className="font-medium text-rose-600">{faNum(amount)} تومان</TD>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </>
        )}

        {tab === "invoices" && (
          <>
            {invoices.length === 0 ? (
              <EmptyState title="فاکتوری در این بازه نیست" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <TH>شماره</TH>
                    <TH>بیمار</TH>
                    <TH>تاریخ</TH>
                    <TH>مبلغ کل</TH>
                    <TH>قابل پرداخت</TH>
                    <TH>وضعیت</TH>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <TD className="font-medium text-brand-700">{faDigits(i.no)}</TD>
                      <TD>{fullName(db.patients.find((p) => p.id === i.patientId))}</TD>
                      <TD className="text-slate-500">{fmtDate(i.date)}</TD>
                      <TD>{faNum(invoiceTotal(i))}</TD>
                      <TD>{faNum(invoiceDue(i, db.insurances))}</TD>
                      <TD>
                        <Badge tone={i.status === "پرداخت شده" ? "green" : "rose"}>{i.status}</Badge>
                      </TD>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </>
        )}

        {tab === "visits" && (
          <>
            {visits.length === 0 ? (
              <EmptyState title="ویزیتی در این بازه نیست" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <TH>بیمار</TH>
                    <TH>پزشک</TH>
                    <TH>تاریخ</TH>
                    <TH>تشخیص</TH>
                    <TH>دارو</TH>
                  </tr>
                </thead>
                <tbody>
                  {visits.map((v) => (
                    <tr key={v.id}>
                      <TD className="font-medium text-slate-800">{fullName(db.patients.find((p) => p.id === v.patientId))}</TD>
                      <TD className="text-slate-500">{db.doctors.find((d) => d.id === v.doctorId)?.name}</TD>
                      <TD className="text-slate-500">{fmtDate(v.date)}</TD>
                      <TD>{v.diagnosis || "—"}</TD>
                      <TD>
                        <Badge tone="violet">
                          {faDigits(v.drugs.length)} قلم <Pill className="mr-1 h-3 w-3" />
                        </Badge>
                      </TD>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
