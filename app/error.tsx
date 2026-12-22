"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // جزئیات خطا فقط در کنسول می‌ماند و به کاربر نشان داده نمی‌شود.
    console.error("page error", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-card">
      <h1 className="text-lg font-bold text-slate-800">خطایی رخ داد</h1>
      <p className="mt-1 text-xs text-slate-500">
        این بخش بارگذاری نشد. داده‌های ذخیره‌شده شما در امان است. یک بار دیگر تلاش کنید.
      </p>
      <button
        onClick={() => reset()}
        className="mt-5 inline-flex items-center rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        تلاش دوباره
      </button>
    </div>
  );
}
