import type { InsuranceConfig, InsurerKey } from "./index.ts";
import { DemoInsuranceAdapter } from "./adapters/demo.ts";
import { TaminInsuranceAdapter } from "./adapters/tamin.ts";
import { SalamatInsuranceAdapter } from "./adapters/salamat.ts";
import type { InsuranceAdapter } from "./adapter.ts";

export type InsuranceSecrets = Partial<Record<InsurerKey, string>>;

export function createInsuranceAdapter(
  insurer: InsurerKey,
  config: InsuranceConfig,
  secrets: InsuranceSecrets = {}
): InsuranceAdapter {
  const provider = config.providers[insurer];
  if (config.demo || !provider.endpoint) {
    return new DemoInsuranceAdapter(insurer);
  }
  const key = secrets[insurer] ?? "";
  if (insurer === "tamin") return new TaminInsuranceAdapter(provider.endpoint, key);
  if (insurer === "salamat") return new SalamatInsuranceAdapter(provider.endpoint, key);
  return new DemoInsuranceAdapter(insurer);
}