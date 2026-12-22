/** انواع مشترک استعلام بیمه — هم در سرور و هم در مرورگر استفاده می‌شود. */

export type InsurerKey = "tamin" | "salamat";

export const INSURERS: Array<{ key: InsurerKey; name: string; insuranceName: string }> = [
  { key: "tamin", name: "تأمین اجتماعی", insuranceName: "تأمین اجتماعی" },
  { key: "salamat", name: "بیمه سلامت", insuranceName: "بیمه سلامت" },
];

export type ProviderConfig = {
  endpoint: string;
  hasKey: boolean;
};

export type InsuranceConfig = {
  demo: boolean;
  providers: Record<InsurerKey, ProviderConfig>;
};

export type InquiryRequest = {
  insurer: InsurerKey;
  nationalId: string;
  birthDate: string;
  patientCode?: string;
};

export type InquiryResult = {
  ok: boolean;
  insurer: InsurerKey;
  source: "online" | "demo";
  eligible: boolean;
  message: string;
  patientName?: string;
  memberId?: string;
  validUntil?: string;
  share?: number;
  checkedAt: string;
};

export const EMPTY_CONFIG: InsuranceConfig = {
  demo: true,
  providers: {
    tamin: { endpoint: "", hasKey: false },
    salamat: { endpoint: "", hasKey: false },
  },
};
