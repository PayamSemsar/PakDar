import Link from "next/link";

export const metadata = {
  title: "صفحه پیدا نشد",
};

export default function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-card">
      <p className="text-4xl font-black text-brand-600">۴۰۴</p>
      <h1 className="mt-2 text-lg font-bold text-slate-800">این صفحه پیدا نشد</h1>
      <p className="mt-1 text-xs text-slate-500">
        نشانی را بررسی کنید یا به صفحه اصلی برگردید.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex items-center rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        بازگشت به صفحه اصلی
      </Link>
    </div>
  );
}
