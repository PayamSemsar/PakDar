import type { InquiryRequest, InquiryResult, InsurerKey } from "./index.ts";
import { fetchWithRetry } from "./retry.ts";
import { nowIso } from "./adapter.ts";

function pickString(input: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const v = input[key];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return undefined;
}

export function parseOnline(insurer: InsurerKey, request: InquiryRequest, raw: unknown): InquiryResult {
  const body = (raw ?? {}) as Record<string, unknown>;
  const data = (body.data ?? body.result ?? body) as Record<string, unknown>;
  const status = pickString(data, ["status", "insuranceStatus", "state"]);
  const flag = data.eligible ?? data.hasInsurance ?? data.valid ?? data.isValid;
  const eligible =
    typeof flag === "boolean"
      ? flag
      : status
      ? /active|valid|فعال|دارد/i.test(status)
      : false;
  const shareRaw = data.share ?? data.sharePercent ?? data.insuranceShare;
  const share = typeof shareRaw === "number" ? shareRaw : undefined;
  const message =
    pickString(data, ["message", "description", "error", "detail"]) ??
    (eligible ? "پوشش بیمه فعال است." : "پوشش بیمه فعال نیست.");
  return {
    ok: true,
    insurer,
    source: "online",
    eligible,
    message,
    patientName: pickString(data, ["fullName", "name", "patientName"]),
    memberId: pickString(data, ["memberId", "insuranceId", "bookletNo"]),
    validUntil: pickString(data, ["validUntil", "expireDate", "toDate"]),
    share,
    checkedAt: nowIso(),
  };
}

export async function httpInquire(
  insurer: InsurerKey,
  endpoint: string,
  key: string,
  request: InquiryRequest
): Promise<InquiryResult> {
  const response = await fetchWithRetry(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: `Bearer ${key}`, "X-Api-Key": key } : {}),
    },
    body: JSON.stringify({
      nationalId: request.nationalId,
      birthDate: request.birthDate || undefined,
      clinicCode: request.patientCode || undefined,
    }),
  });

  const raw = await response.json().catch(() => ({}));
  if (!response.ok) {
    const parsed = parseOnline(insurer, request, raw);
    return {
      ...parsed,
      ok: false,
      eligible: false,
      message: parsed.message || `سرویس بیمه پاسخ خطا داد (${response.status}).`,
    };
  }
  return parseOnline(insurer, request, raw);
}

export async function httpTestConnection(endpoint: string, key: string): Promise<{ ok: boolean; message: string }> {
  if (!endpoint) return { ok: false, message: "آدرس سرویس وارد نشده است." };
  try {
    const response = await fetchWithRetry(endpoint, {
      method: "GET",
      headers: key ? { Authorization: `Bearer ${key}`, "X-Api-Key": key } : {},
    }, { timeoutMs: 8000, retries: 1 });
    if (response.ok) return { ok: true, message: "اتصال برقرار است." };
    return { ok: false, message: `سرویس پاسخ خطا داد (${response.status}).` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "ارتباط برقرار نشد.",
    };
  }
}