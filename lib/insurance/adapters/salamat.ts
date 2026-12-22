import type { InquiryRequest, InquiryResult, InsurerKey } from "../index.ts";
import type { InsuranceAdapter } from "../adapter.ts";
import { httpInquire, httpTestConnection } from "../http.ts";

export class SalamatInsuranceAdapter implements InsuranceAdapter {
  readonly insurer: InsurerKey = "salamat";

  readonly endpoint: string;
  readonly key: string;

  constructor(endpoint: string, key: string) {
    this.endpoint = endpoint;
    this.key = key;
  }

  async inquire(request: InquiryRequest): Promise<InquiryResult> {
    return httpInquire("salamat", this.endpoint, this.key, request);
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    return httpTestConnection(this.endpoint, this.key);
  }
}