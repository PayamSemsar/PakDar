"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { InsuranceConfig, InsurerKey } from "@/lib/insurance";

export function useInsuranceConfig() {
  const [config, setConfig] = useState<InsuranceConfig | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<InsuranceConfig>("/api/insurance/config")
      .then(setConfig)
      .catch(() => setError("تنظیمات اتصال بیمه خوانده نشد."));
  }, []);

  return { config, setConfig, error };
}

export async function saveInsuranceConfig(input: {
  demo: boolean;
  provider: InsurerKey;
  endpoint: string;
  key: string;
}): Promise<InsuranceConfig> {
  return api<InsuranceConfig>("/api/insurance/config", { method: "POST", body: input });
}
