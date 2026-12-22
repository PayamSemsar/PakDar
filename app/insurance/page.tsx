"use client";

import { useState } from "react";
import { ShieldCheck, Search, Loader2, PlugZap, CheckCircle2, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { INSURERS, type InquiryResult, type InsurerKey } from "@/lib/insurance";
import { Badge, Button, Card, Field, Input, PageHeader, Select } from "@/components/ui";
import { faDigits } from "@/lib/date";
import { maskNationalId } from "@/lib/insurance/mask";

export default function InsurancePage() {
  const [insurer, setInsurer] = useState<InsurerKey>("tamin");
  const [nationalId, setNationalId] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [result, setResult] = useState<InquiryResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function inquire() {
    setError("");
    setResult(null);
    const clean = nationalId.replace(/\D/g, "");
    if (!/^\d{10}$/.test(clean)) {
      setError("کد ملی باید ۱۰ رقم باشد.");
      return;
    }
    setLoading(true);
    try {
      const res = await api<InquiryResult>("/api/insurance/inquiry", {
        method: "POST",
        body: { insurer, nationalId: clean, birthDate },
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "استعلام انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api<{ ok: boolean; message: string }>("/api/insurance/test-connection", {
        method: "POST",
        body: { provider: insurer },
      });
      setTestResult(res);
    } catch (e) {
      setTestResult({ ok: false, message: e instanceof Error ? e.message : "تست انجام نشد." });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="استعلام بیمه" subtitle="استعلام پوشش بیمه با کد ملی و تاریخ تولد" />
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="بیمه‌گر">
            <Select value={insurer} onChange={(e) => setInsurer(e.target.value as InsurerKey)}>
              {INSURERS.map((i) => (
                <option key={i.key} value={i.key}>
                  {i.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="کد ملی *">
            <Input
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              dir="ltr"
              placeholder="۰۰۱۲۳۴۵۶۷۸"
              inputMode="numeric"
            />
          </Field>
          <Field label="تاریخ تولد (میلادی)">
            <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} dir="ltr" />
          </Field>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={inquire} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? "در حال استعلام..." : "استعلام"}
          </Button>
          <Button variant="secondary" onClick={testConnection} disabled={testing}>
            <PlugZap className="h-4 w-4" /> {testing ? "در حال تست..." : "تست اتصال"}
          </Button>
          {testResult && (
            <span className={`flex items-center gap-1 text-xs ${testResult.ok ? "text-emerald-600" : "text-rose-600"}`}>
              {testResult.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
              {testResult.message}
            </span>
          )}
        </div>

        {nationalId && (
          <p className="mt-2 text-[11px] text-slate-400">کد ملی ماسک شده در لاگ: {maskNationalId(nationalId)}</p>
        )}

        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

        {result && (
          <div
            className={`mt-4 rounded-2xl border p-4 ${
              result.eligible ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.eligible ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-600" />
                )}
                <p className="text-sm font-bold text-slate-800">
                  {result.eligible ? "پوشش بیمه فعال است" : "پوشش بیمه فعال نیست"}
                </p>
              </div>
              <Badge tone={result.source === "online" ? "blue" : "amber"}>
                {result.source === "online" ? "اتصال واقعی" : "نمایشی"}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-slate-600">{result.message}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
              {result.patientName && (
                <p>
                  <span className="text-slate-400">نام: </span>
                  {result.patientName}
                </p>
              )}
              {result.memberId && (
                <p>
                  <span className="text-slate-400">شماره دفترچه: </span>
                  {faDigits(result.memberId)}
                </p>
              )}
              {result.share !== undefined && (
                <p>
                  <span className="text-slate-400">سهم بیمه: </span>
                  {faDigits(result.share)}٪
                </p>
              )}
              {result.validUntil && (
                <p>
                  <span className="text-slate-400">اعتبار تا: </span>
                  {result.validUntil}
                </p>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}