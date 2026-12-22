"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Invoice } from "@/lib/types";
import { useData } from "@/lib/store";
import { faDigits, faNum, fmtDate, tehranTime } from "@/lib/date";
import { fullName, insuranceAmount, invoiceDue, invoiceTotal, supplementAmount } from "@/lib/helpers";

export type ReceiptVariant = "full" | "simple";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex border-b border-black last:border-b-0">
      <div className="w-24 shrink-0 border-l border-black px-2 py-1 font-bold">{label}</div>
      <div className="flex-1 px-2 py-1">{value}</div>
    </div>
  );
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex border-b border-black last:border-b-0 ${strong ? "font-bold" : ""}`}>
      <div className="flex-1 whitespace-nowrap px-2 py-1">{label}</div>
      <div className="w-20 shrink-0 px-2 py-1 text-left" dir="ltr">
        {value}
      </div>
    </div>
  );
}

export function Receipt({ invoice, variant }: { invoice: Invoice; variant: ReceiptVariant }) {
  const { db } = useData();
  const patient = db.patients.find((p) => p.id === invoice.patientId);
  const doctor = db.doctors.find((d) => d.id === invoice.doctorId);
  const base = db.insurances.find((i) => i.id === invoice.insuranceId);
  const supplemental = db.insurances.find((i) => i.id === invoice.supplementalId);
  const time = faDigits(tehranTime());
  const paperWidth = db.settings.paperWidth === 80 ? 74 : 52;
  const total = invoiceTotal(invoice);
  const baseShare = insuranceAmount(invoice, db.insurances);
  const suppShare = supplementAmount(invoice, db.insurances);

  return (
    <div
      className="mx-auto overflow-hidden bg-white px-2 py-2 text-[11px] leading-5 text-black"
      style={{ width: `${paperWidth}mm` }}
    >
      <div className="border-t-2 border-dashed border-black pt-1.5">
        <div className="border-2 border-dashed border-black px-2 py-1.5 text-center">
          <p className="text-[15px] font-bold">{db.settings.clinicName || "درمانگاه"}</p>
          {db.settings.phone && (
            <p className="mt-0.5 text-[10px]" dir="ltr">
              {faDigits(db.settings.phone)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-1.5 border-2 border-black">
        <div className="flex border-b border-black text-[8px]">
          <div className="w-[8mm] shrink-0 whitespace-nowrap border-l border-black px-1 py-1 font-bold">ساعت</div>
          <div className="w-[11mm] shrink-0 whitespace-nowrap px-1 py-1">{time}</div>
          <div className="w-[8mm] shrink-0 whitespace-nowrap border-l border-black px-1 py-1 font-bold">تاریخ</div>
          <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap px-1 py-1">{fmtDate(invoice.date)}</div>
        </div>
        <Row label="بیمار" value={fullName(patient)} />
        <Row label="کد ملی" value={patient?.nationalId ? faDigits(patient.nationalId) : "—"} />
        <Row label="پزشک" value={doctor?.name ?? "—"} />
        {variant === "full" && (
          <>
            <Row label="بیمه پایه" value={base?.name ?? "آزاد"} />
            <Row label="بیمه تکمیلی" value={supplemental?.name ?? "ندارد"} />
          </>
        )}
        <div className="flex">
          <div className="w-[11mm] shrink-0 border-l border-black px-1 py-1 font-bold">نوبت</div>
          <div className="w-[12mm] shrink-0 px-1 py-1">{faDigits(invoice.no)}</div>
          <div className="w-[13mm] shrink-0 border-l border-black px-1 py-1 font-bold">پرونده</div>
          <div className="flex-1 px-1 py-1">{patient?.code ? faDigits(patient.code) : "—"}</div>
        </div>
      </div>

      <div className="mt-1.5 border-2 border-black">
        <div className="flex border-b border-black text-[10px] font-bold">
          <div className="min-w-0 flex-1 px-1 py-1">خدمت</div>
          <div className="w-8 shrink-0 border-r border-black px-1 py-1 text-center">تعداد</div>
          <div className="w-[17mm] shrink-0 border-r border-black px-1 py-1 text-left">مبلغ</div>
        </div>
        {invoice.items.map((item, i) => (
          <div key={`${item.title}-${i}`} className="flex border-b border-black text-[10px] last:border-b-0">
            <div className="min-w-0 flex-1 break-words px-1 py-1">{item.title}</div>
            <div className="w-8 shrink-0 border-r border-black px-1 py-1 text-center">{faDigits(item.qty)}</div>
            <div className="w-[17mm] shrink-0 border-r border-black px-1 py-1 text-left" dir="ltr">
              {faNum(item.qty * item.price)}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-1.5 border-2 border-black">
        {variant === "full" ? (
          <>
            <TotalRow label="هزینه کل" value={faNum(total)} />
            <TotalRow label="سهم بیمه تکمیلی" value={faNum(suppShare)} />
            <TotalRow label="سهم بیمه پایه" value={faNum(baseShare)} />
            <TotalRow label="قابل پرداخت" value={faNum(invoiceDue(invoice, db.insurances))} strong />
          </>
        ) : (
          <TotalRow label="قابل پرداخت" value={faNum(invoiceDue(invoice, db.insurances))} strong />
        )}
      </div>

      <div className="mt-2 flex items-end justify-between gap-2 text-[10px]">
        <span>مهر و امضا</span>
        <span className="text-left">{db.settings.manager || ""}</span>
      </div>
      <p className="mt-2 border-t-2 border-dashed border-black pt-1.5 text-center text-[9px] leading-4">
        لطفاً در نگهداری فیش دقت فرمایید. صدور دوباره امکان‌پذیر نمی‌باشد.
      </p>
    </div>
  );
}

/** نسخه چاپی فیش؛ فقط همین بخش در پرینتر چاپ می‌شود. */
export function ReceiptForPrint({ invoice, variant }: { invoice: Invoice; variant: ReceiptVariant }) {
  const { db } = useData();
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.createElement("div");
    el.id = "receipt-print";
    document.body.appendChild(el);
    document.body.classList.add("printing-doc");
    setHost(el);
    return () => {
      document.body.classList.remove("printing-doc");
      el.remove();
    };
  }, []);

  if (!host) return null;
  const paper = db.settings.paperWidth === 80 ? 80 : 58;
  return createPortal(
    <>
      <style>{`@page { size: ${paper}mm auto; margin: 2mm; }`}</style>
      <Receipt invoice={invoice} variant={variant} />
    </>,
    host
  );
}
