"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  Stethoscope,
  Pill,
  ReceiptText,
  Wallet,
  BarChart3,
  Settings,
  HeartPulse,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { canAccess, ROLE_LABEL } from "@/lib/roles";
import { faDigits, MONTHS, WEEKDAYS, isoToday, tehranParts, tehranTime, todayJalali } from "@/lib/date";

const NAV = [
  { href: "/", label: "داشبورد", icon: LayoutDashboard, roles: ["admin"] },
  { href: "/patients", label: "بیماران", icon: Users, roles: ["admin", "doctor", "reception", "cashier"] },
  { href: "/reception", label: "پذیرش", icon: ClipboardList, roles: ["admin", "reception"] },
  { href: "/visits", label: "ویزیت", icon: Stethoscope, roles: ["admin", "doctor", "reception"] },
  { href: "/pharmacy", label: "دارو", icon: Pill, roles: ["admin", "doctor", "reception"] },
  { href: "/services", label: "خدمات", icon: ReceiptText, roles: ["admin", "cashier"] },
  { href: "/cashier", label: "صندوق", icon: Wallet, roles: ["admin", "cashier"] },
  { href: "/reports", label: "گزارش‌ها", icon: BarChart3, roles: ["admin", "cashier"] },
  { href: "/settings", label: "تنظیمات", icon: Settings, roles: ["admin"] },
  { href: "/insurance", label: "استعلام بیمه", icon: ShieldCheck, roles: ["admin"] },
  { href: "/help", label: "راهنما", icon: BookOpen, roles: ["admin", "doctor", "reception", "cashier"] },
] as const;

const IDLE_MS = 2 * 60 * 60 * 1000;

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { db, sync, notice } = useData();
  const { user, logout } = useAuth();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // کاربر عادی به جای داشبورد، به بیماران می‌رود
  useEffect(() => {
    if (user && user.role !== "admin" && pathname === "/") {
      router.replace("/patients");
    }
  }, [user, pathname, router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void logout(), IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, reset));
    };
  }, [logout]);

  if (!user) return null;

  const j = todayJalali();
  const waiting = now
    ? db.appointments.filter((a) => a.date === isoToday() && a.status === "در انتظار").length
    : 0;
  const nav = NAV.filter((item) => (item.roles as readonly string[]).includes(user.role));

  if (!now) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <HeartPulse className="h-5 w-5 text-brand-500" />
          در حال بارگذاری درمانگاه پاکدار...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-brand-600 p-1.5 text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-4 text-slate-800">{db.settings.clinicName || "درمانگاه پاکدار"}</p>
              <p className="text-[10px] text-slate-400">{WEEKDAYS[tehranParts().weekday]} {faDigits(j.jd)} {MONTHS[j.jm - 1]} {faDigits(j.jy)} — ساعت {faDigits(tehranTime(now, true))} (تهران)</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(user.role === "admin" || user.role === "reception") && (
              <Link href="/reception" className="hidden items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100 sm:flex">
                <ClipboardList className="h-3.5 w-3.5" /> پذیرش سریع
              </Link>
            )}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                {user.name.slice(0, 2)}
              </div>
              <div className="hidden sm:block">
                <p className="text-[11px] font-semibold leading-4 text-slate-700">{user.name}</p>
                <p className="text-[10px] leading-3 text-slate-400">{ROLE_LABEL[user.role]}</p>
              </div>
              <button onClick={() => logout()} title="خروج" aria-label="خروج" className="mr-1 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <nav aria-label="بخش‌های اصلی" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 sm:px-5">
          {nav.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "flex items-center gap-1.5 whitespace-nowrap rounded-t-lg border px-3 py-2 text-xs font-medium transition-colors " +
                  (active
                    ? "border-slate-200 border-b-white bg-white text-brand-700"
                    : "border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-700")
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {item.href === "/reception" && waiting > 0 && (
                  <span className="rounded-md bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">{faDigits(waiting)}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {sync === "offline" && (
          <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-[11px] text-amber-800 sm:px-6">
            <ShieldAlert className="h-3.5 w-3.5" />
            ارتباط با سرور قطع است. همه تغییرها روی این کامپیوتر نگه داشته شده و پس از وصل شدن ارسال می‌شود.
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 bg-rose-50 px-4 py-2 text-[11px] text-rose-800 sm:px-6">
            <ShieldAlert className="h-3.5 w-3.5" />
            {notice}
          </div>
        )}
      </header>

      <main id="main" className="px-4 py-5 sm:px-6 lg:px-8">
        {canAccess(user.role, pathname) ? children : (
          <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-card">
            <div className="mx-auto mb-3 w-fit rounded-2xl bg-rose-50 p-3 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <p className="font-bold text-slate-800">دسترسی به این بخش ندارید</p>
            <p className="mt-1 text-xs text-slate-500">
              نقش شما «{ROLE_LABEL[user.role]}» است. برای این صفحه با کاربری مناسب وارد شوید.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}