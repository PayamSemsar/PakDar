/**
 * اعتبارسنجی و پاک‌سازی ورودی‌های شبکه.
 * هیچ تغییر خامی بدون این بررسی‌ها روی فایل داده نمی‌نشیند.
 */

const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** سقف اندازه بدنه درخواست: ۲ مگابایت. */
export const MAX_BODY_BYTES = 2_000_000;
const MAX_STRING = 4000;
const MAX_DEPTH = 6;
const MAX_ARRAY = 2000;
const MAX_KEYS = 80;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** خواندن بدنه JSON با سقف اندازه. مقدار نامعتبر یا بزرگ، null می‌شود. */
export async function readJsonBody<T = unknown>(request: Request, maxBytes = MAX_BODY_BYTES): Promise<T | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  let text: string;
  try {
    text = await request.text();
  } catch {
    return null;
  }
  if (!text || text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function valueIsSafe(value: unknown, depth: number): boolean {
  if (value === null) return true;
  const type = typeof value;
  if (type === "string") return (value as string).length <= MAX_STRING;
  if (type === "number") return Number.isFinite(value);
  if (type === "boolean") return true;
  if (depth >= MAX_DEPTH) return false;
  if (Array.isArray(value)) {
    return value.length <= MAX_ARRAY && value.every((item) => valueIsSafe(item, depth + 1));
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length > MAX_KEYS) return false;
    return keys.every((key) => !FORBIDDEN_KEYS.has(key) && valueIsSafe(value[key], depth + 1));
  }
  return false;
}

/** آیا این مقدار برای ذخیره بی‌خطر است؟ (عمق، طول، کلیدهای خطرناک) */
export function isSafePayload(value: unknown): boolean {
  return valueIsSafe(value, 0);
}

/** کلیدهای یک شیء همه از فهرست مجاز باشند. */
export function hasOnlyAllowedFields(input: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(input).every((key) => allowed.includes(key));
}
