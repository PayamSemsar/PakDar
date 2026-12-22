"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, ShieldAlert, Loader2, Search, Info } from "lucide-react";
import { useData } from "@/lib/store";
import { api } from "@/lib/api";
import { INSURERS, type InquiryResult, type InsurerKey } from "@/lib/insurance";
import { Badge, Button, Field, Input, Modal, Select } from "@/components/ui";
import { faDigits, fmtDate, tehranTime } from "@/lib/date";
import { fullName } from "@/lib/helpers";

export default function InsuranceInquiry({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, patch } = useData();
  const [patientId, setPatientId] = useState("");
  const [insurer, setInsurer] = useState<InsurerKey>("tamin");
  const [nationalId, setNationalId] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [result, setResult] = useState<InquiryResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError("");
    setApplied(false);
    const first = db.patients[0];
    if (first) {
      setPatientId(first.id);
      setNationalId(first.nationalId);
      setBirthDate(first.birthDate);
    }
  }, [open, db.patients]);

  function choosePatient(id: string) {
    setPatientId(id);
    const p = db.patients.find((x) => x.id === id);
    setNationalId(p?.nationalId ?? "");
    setBirthDate(p?.birthDate ?? "");
    setResult(null);
  }

  async function inquire() {
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const res = await api<InquiryResult>("/api/insurance/inquiry", {
        method: "POST",
        body: { insurer, nationalId, birthDate, patientCode: db.patients.find((p) => p.id === patientId)?.code },
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "استعلام انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  function applyToPatient() {
    if (!result || !patientId) return;
    const target = db.insurances.find((i) => i.name === INSURERS.find((x) => x.key === result.insurer)?.insuranceName);
    if (!target) {
      setError("بیمه پایه متناظر در فهرست بیمه‌ها پیدا نشد. از بخش خدمات و بیمه اضافه کنید.");
      return;
    }
    patch("patients", patientId, { insuranceId: target.id });
    setApplied(true);
  }

  const patient = db.patients.find((p) => p.id === patientId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="استعلام بیمه"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            بستن
          </Button>
          <Button onClick={inquire} disabled={loading || !nationalId.trim()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? "در حال استعلام..." : "استعلام"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="بیمار">
          <Select value={patientId} onChange={(e) => choosePatient(e.target.value)}>
            <option value="">— بدون بیمار (استعلام آزاد) —</option>
            {db.patients.map((p) => (
              <option key={p.id} value={p.id}>
                {fullName(p)} — {p.code}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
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
          <div className="flex items-end pb-2 text-[11px] text-slate-400">
            {patient ? `کد پرونده: ${faDigits(patient.code)}` : "استعلام بدون ثبت روی پرونده"}
          </div>
        </div>

        <p className="flex items-start gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          اگر آدرس سرویس بیمه در تنظیمات وارد نشده باشد، پاسخ در حالت نمایشی و بدون تماس با بیمه صادر می‌شود.
        </p>

        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

        {result && (
          <div
            className={`rounded-2xl border p-4 ${
              result.eligible ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.eligible ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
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
                  {fmtDate(result.validUntil.slice(0, 10))}
                </p>
              )}
              <p className="col-span-2 text-slate-400">زمان استعلام: {tehranTime(new Date(result.checkedAt))} (تهران)</p>
            </div>
            {patient && result.eligible && (
              <div className="mt-3">
                {applied ? (
                  <p className="text-xs font-medium text-emerald-700">بیمه بیمار به‌روزرسانی شد.</p>
                ) : (
                  <Button size="sm" variant="secondary" onClick={applyToPatient}>
                    ثبت بیمه پایه روی پرونده بیمار
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
