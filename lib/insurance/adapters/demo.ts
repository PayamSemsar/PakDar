import type { InquiryRequest, InquiryResult, InsurerKey } from "../index.ts";
import { INSURERS } from "../index.ts";
import type { InsuranceAdapter } from "../adapter.ts";
import { nowIso } from "../adapter.ts";

export class DemoInsuranceAdapter implements InsuranceAdapter {
  readonly insurer: InsurerKey;

  constructor(insurer: InsurerKey) {
    this.insurer = insurer;
  }

  async inquire(request: InquiryRequest): Promise<InquiryResult> {
    const eligible = request.nationalId.slice(-1) !== "0";
    const validUntil = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const name = INSURERS.find((i) => i.key === request.insurer)?.name ?? "بیمه";
    return {
      ok: true,
      insurer: request.insurer,
      source: "demo",
      eligible,
      message: eligible
        ? `پوشش ${name} فعال است (نتیجه نمایشی).`
        : `پوشش ${name} فعال نیست (نتیجه نمایشی).`,
      memberId: request.nationalId,
      validUntil: eligible ? validUntil : undefined,
      share: eligible ? 70 : 0,
      checkedAt: nowIso(),
    };
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    return { ok: true, message: "حالت نمایشی فعال است." };
  }
}