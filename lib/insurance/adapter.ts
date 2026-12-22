import type { InquiryRequest, InquiryResult, InsurerKey } from "./index.ts";

export interface InsuranceAdapter {
  readonly insurer: InsurerKey;
  inquire(request: InquiryRequest): Promise<InquiryResult>;
  testConnection(): Promise<{ ok: boolean; message: string }>;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function normalizeNationalId(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}