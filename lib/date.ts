import { toGregorian, toJalaali, jalaaliMonthLength } from "jalaali-js";

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function faDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function faNum(n: number | undefined | null): string {
  if (n === undefined || n === null || Number.isNaN(n)) return "۰";
  return faDigits(n.toLocaleString("en-US"));
}

/** همه تاریخ و ساعت‌های برنامه به وقت تهران است، نه وقت کامپیوتر. */
export const TEHRAN_TZ = "Asia/Tehran";

const EN_WEEKDAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

/** اجزای تاریخ و ساعت میلادی به وقت تهران. */
export function tehranParts(at: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
} {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TEHRAN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const parts: Record<string, string> = {};
  for (const part of fmt.formatToParts(at)) parts[part.type] = part.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: Math.max(0, EN_WEEKDAYS.indexOf(parts.weekday)),
  };
}

/** ساعت تهران، مثل 14:35 یا 14:35:07 */
export function tehranTime(at: Date = new Date(), withSeconds = false): string {
  const p = tehranParts(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(p.hour)}:${pad(p.minute)}${withSeconds ? ":" + pad(p.second) : ""}`;
}

/** تاریخ میلادی یک لحظه به وقت تهران، مثل 2026-12-13 */
export function tehranDateIso(at: Date = new Date()): string {
  const p = tehranParts(at);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** تاریخ شمسی امروز به وقت تهران. */
export function todayJalali(): { jy: number; jm: number; jd: number } {
  const p = tehranParts();
  return toJalaali(p.year, p.month, p.day);
}

export function isoToday(): string {
  const p = tehranParts();
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function isoFromJalali(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`;
}

/** Accepts ISO (yyyy-mm-dd) and returns Jalali display "۱۴۰۵/۰۹/۲۲" */
export function fmtDate(iso: string | undefined | null): string {
  if (!iso) return "—";
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) return iso;
  const j = toJalaali(parts[0], parts[1], parts[2]);
  return faDigits(`${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
}

export const MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

export const WEEKDAYS = ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dd}`;
}

export function lastNDays(n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDaysIso(isoToday(), -i));
  return out;
}

export function shortDate(iso: string): string {
  const parts = iso.split("-").map(Number);
  const j = toJalaali(parts[0], parts[1], parts[2]);
  return `${faDigits(j.jm)}/${faDigits(j.jd)}`;
}

export function parseJalaliText(text: string): string | null {
  // Accepts 1405/09/22 or ۱۴۰۵/۰۹/۲۲
  const normalized = text
    .replace(/[۰-۹]/g, (c) => String(FA_DIGITS.indexOf(c)))
    .replace(/[^\d/]/g, "");
  const m = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jm < 1 || jm > 12 || jd < 1 || jd > jalaaliMonthLength(jy, jm)) return null;
  return isoFromJalali(jy, jm, jd);
}

export function ageFromBirth(iso: string): number {
  if (!iso) return 0;
  const b = new Date(iso + "T00:00:00");
  const now = tehranParts();
  let age = now.year - b.getFullYear();
  if (now.month - 1 < b.getMonth() || (now.month - 1 === b.getMonth() && now.day < b.getDate())) age--;
  return Math.max(0, age);
}
