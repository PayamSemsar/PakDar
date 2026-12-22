"use client";

import { useEffect, useState } from "react";
import { HeartPulse, LogIn, Eye, EyeOff, UserRound, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui";
import { faDigits, MONTHS, WEEKDAYS, tehranParts, tehranTime, todayJalali } from "@/lib/date";

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState("");

  useEffect(() => {
    const tick = () => {
      const j = todayJalali();
      const day = WEEKDAYS[tehranParts().weekday];
      setClock(
        `${day} ${faDigits(j.jd)} ${MONTHS[j.jm - 1]} ${faDigits(j.jy)} — ساعت ${faDigits(tehranTime())} به وقت تهران`
      );
    };
    tick();
    const id = setInterval(tick, 1000 * 30);
    return () => clearInterval(id);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-brand-50 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-2">
        {/* پنل برند */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-600 to-brand-900 p-8 text-white md:flex">
          <div className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="absolute -bottom-24 -right-10 h-64 w-64 rounded-full bg-white/10" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white/15 p-2.5">
                <HeartPulse className="h-7 w-7" />
              </div>
              <div>
                <p className="text-lg font-bold leading-6">درمانگاه پاکدار</p>
                <p className="text-[11px] text-brand-100">سیستم مدیریت درمانگاه</p>
              </div>
            </div>
            <h1 className="mt-10 text-2xl font-bold leading-9">
              پرونده، نوبت، ویزیت و حساب
              <br />
              همه در یک جا
            </h1>
            <ul className="mt-6 space-y-2.5 text-xs text-brand-100">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> داده روی سرور درمانگاه ذخیره می‌شود
              </li>
              <li className="flex items-center gap-2">
                <UserRound className="h-4 w-4" /> هر کاربر با نقش خودش وارد می‌شود
              </li>
              <li className="flex items-center gap-2">
                <HeartPulse className="h-4 w-4" /> پزشک، منشی، حسابدار و مدیر
              </li>
            </ul>
          </div>
          <p className="relative text-[11px] text-brand-200">
            در شبکه داخلی درمانگاه، روی هر کامپیوتر با همین نشانی باز می‌شود.
          </p>
        </div>

        {/* فرم ورود */}
        <div className="flex flex-col justify-center p-6 sm:p-9">
          <div className="mb-7 flex items-center gap-2 md:hidden">
            <div className="rounded-xl bg-brand-600 p-2 text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <p className="font-bold text-slate-800">درمانگاه پاکدار</p>
          </div>

          <h2 className="text-xl font-bold text-slate-800">ورود به سیستم</h2>
          <p className="mt-1 text-xs text-slate-500">{clock || " "}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">نام کاربری</span>
              <div className="relative">
                <UserRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  dir="ltr"
                  placeholder="username"
                  className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">کلمه عبور</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  dir="ltr"
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-10 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                  aria-label="نمایش کلمه عبور"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

            <Button type="submit" disabled={busy} className="w-full py-3">
              <LogIn className="h-4 w-4" />
              {busy ? "در حال ورود..." : "ورود"}
            </Button>
          </form>

          <p className="mt-6 text-center text-[11px] leading-5 text-slate-400">
            نام کاربری و کلمه عبور را از مدیر درمانگاه بگیرید.
            <br />
            پس از پایان کار، از دکمه «خروج» بالای صفحه استفاده کنید.
          </p>
        </div>
      </div>
    </div>
  );
}
