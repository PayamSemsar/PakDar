"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Appointment } from "@/lib/types";
import { useData } from "@/lib/store";
import { faDigits, fmtDate } from "@/lib/date";
import { fullName } from "@/lib/helpers";

/** فیش نوبت برای پرینتر حرارتی (۵۸ یا ۸۰ میلی‌متر). */
export function AppointmentTicket({ appointment }: { appointment: Appointment }) {
  const { db } = useData();
  const patient = db.patients.find((p) => p.id === appointment.patientId);
  const doctor = db.doctors.find((d) => d.id === appointment.doctorId);
  const width = db.settings.paperWidth === 80 ? 74 : 52;

  return (
    <div className="mx-auto bg-white px-1 py-2 text-[11px] leading-5 text-black" style={{ width: `${width}mm` }}>
      <div className="border-2 border-black p-2 text-center">
        <p className="text-[14px] font-bold">{db.settings.clinicName || "درمانگاه"}</p>
        {db.settings.phone && (
          <p className="mt-0.5 text-[10px]" dir="ltr">
            {faDigits(db.settings.phone)}
          </p>
        )}
      </div>

      <div className="mt-1 border-2 border-black py-1 text-center">
        <p className="text-[10px] font-bold">شماره نوبت</p>
        <p className="text-[34px] font-bold leading-[38px]">{faDigits(appointment.queueNo)}</p>
      </div>

      <div className="mt-1 border-2 border-black">
        <div className="flex border-b border-black">
          <span className="w-[18mm] shrink-0 border-l border-black px-1 py-1 font-bold">بیمار</span>
          <span className="flex-1 px-1 py-1">{fullName(patient)}</span>
        </div>
        <div className="flex border-b border-black">
          <span className="w-[18mm] shrink-0 border-l border-black px-1 py-1 font-bold">پزشک</span>
          <span className="flex-1 px-1 py-1">{doctor?.name ?? "—"}</span>
        </div>
        <div className="flex border-b border-black">
          <span className="w-[18mm] shrink-0 border-l border-black px-1 py-1 font-bold">تاریخ</span>
          <span className="flex-1 px-1 py-1">{fmtDate(appointment.date)}</span>
        </div>
        <div className="flex border-b border-black">
          <span className="w-[18mm] shrink-0 border-l border-black px-1 py-1 font-bold">ساعت</span>
          <span className="flex-1 px-1 py-1">{faDigits(appointment.time)}</span>
        </div>
        <div className="flex">
          <span className="w-[18mm] shrink-0 border-l border-black px-1 py-1 font-bold">پرونده</span>
          <span className="flex-1 px-1 py-1">{patient?.code ? faDigits(patient.code) : "—"}</span>
        </div>
      </div>

      <p className="mt-2 text-center text-[10px] leading-4">لطفاً تا اعلام نام شما در سالن انتظار بمانید.</p>
      <p className="mt-1 text-center text-[9px] leading-4">این نوبت فقط برای همان روز معتبر است.</p>
    </div>
  );
}

export function TicketForPrint({ appointment }: { appointment: Appointment }) {
  const { db } = useData();
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.createElement("div");
    el.id = "ticket-print";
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
      <AppointmentTicket appointment={appointment} />
    </>,
    host
  );
}
