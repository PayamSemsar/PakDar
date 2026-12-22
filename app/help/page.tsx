"use client";

import { BookOpen, CalendarClock, Printer, ReceiptText, ShieldCheck, Stethoscope, Wallet, DatabaseBackup } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/roles";

function Section({
  icon,
  title,
  steps,
}: {
  icon: React.ReactNode;
  title: string;
  steps: string[];
}) {
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2 text-brand-700">
        {icon}
        <h2 className="text-sm font-bold">{title}</h2>
      </div>
      <ol className="list-inside list-decimal space-y-1 text-xs leading-6 text-slate-600">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </Card>
  );
}

export default function HelpPage() {
  const { db } = useData();
  const { user } = useAuth();

  return (
    <div>
      <PageHeader title="راهنمای استفاده" subtitle="کارهای روزانه هر بخش، به ترتیب" />

      <div className="mb-4 flex items-start gap-2 rounded-xl bg-brand-50/60 px-3 py-2 text-[11px] text-brand-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          شما با نقش «{user ? ROLE_LABEL[user.role] : "—"}» وارد شده‌اید. برای پایان کار همیشه دکمه «خروج» را بزنید.
          بعد از ۲ ساعت بی‌کاری، برنامه خودش خارج می‌شود.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Section
          icon={<CalendarClock className="h-4 w-4" />}
          title="پذیرش و نوبت‌دهی"
          steps={[
            "اول بیمار را در صفحه «بیماران» ثبت کنید یا جست‌وجو کنید.",
            "در صفحه «پذیرش و نوبت‌دهی» بیمار، پزشک، تاریخ و ساعت را انتخاب کنید.",
            "شماره نوبت خودکار داده می‌شود. فیش نوبت را چاپ کنید.",
            "وقتی پزشک ویزیت را ثبت کرد، نوبت همان روز «پایان یافته» می‌شود.",
          ]}
        />
        <Section
          icon={<Stethoscope className="h-4 w-4" />}
          title="ویزیت و نسخه"
          steps={[
            "در صف انتظار، دکمه «ویزیت» بیمار را بزنید.",
            "شکایت، تشخیص و توصیه را بنویسید.",
            "خدمات انجام‌شده و داروهای تجویزی را اضافه کنید. موجودی دارو خودکار کم می‌شود.",
            "با دکمه «فاکتور»، اقلام ویزیت به صندوق فرستاده می‌شود.",
          ]}
        />
        <Section
          icon={<Wallet className="h-4 w-4" />}
          title="صندوق و فاکتور"
          steps={[
            "برای فاکتور تازه، «فاکتور جدید» را بزنید و بیمار را انتخاب کنید.",
            "خدمت را اضافه کنید. بیمه پایه و تکمیلی سهم خودکار دارند.",
            "مبلغ پرداخت اولیه را وارد کنید و فاکتور را ثبت کنید.",
            "برای دریافت بقیه وجه، دکمه «پرداخت» را بزنید. پس از تسویه، وضعیت «پرداخت شده» می‌شود.",
          ]}
        />
        <Section
          icon={<Printer className="h-4 w-4" />}
          title="چاپ فیش"
          steps={[
            "در صفحه صندوق، دکمه چاپ فاکتور را بزنید.",
            "«فیش ساده» برای مشتری است. «فیش کامل» سهم بیمه را هم نشان می‌دهد.",
            "عرض کاغذ در «تنظیمات پایه» روی ۵۸ یا ۸۰ میلی‌متر تنظیم می‌شود.",
            "در پنجره چاپ، پرینتر حرارتی را انتخاب کنید و حاشیه را کم بگذارید.",
          ]}
        />
        <Section
          icon={<ReceiptText className="h-4 w-4" />}
          title="خدمات، بیمه و دارو"
          steps={[
            "خدمات و تعرفه‌ها در صفحه «خدمات و بیمه» ثبت می‌شوند.",
            "دارو و موجودی در صفحه «دارو و انبار» است. برای ورود دارو، رسید انبار ثبت کنید.",
            "اگر موجودی دارو کم شود، هشدار در همان صفحه دیده می‌شود.",
          ]}
        />
        <Section
          icon={<DatabaseBackup className="h-4 w-4" />}
          title="پشتیبان‌گیری"
          steps={[
            "هر روز یک نسخه از داده در پوشه data/backups روی کامپیوتر سرور ساخته می‌شود.",
            "۳۰ نسخه آخر نگه داشته می‌شود.",
            "برای پشتیبان دستی، در «تنظیمات پایه» فایل پشتیبان را دریافت کنید.",
            "داده درمانگاه: " + (db.settings.clinicName || "درمانگاه"),
          ]}
        />
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400">
        <BookOpen className="h-3.5 w-3.5" /> اگر بخشی از کار را پیدا نکردید، با مدیر درمانگاه تماس بگیرید.
      </p>
    </div>
  );
}
