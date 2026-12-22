import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { EMPTY_CONFIG, INSURERS, type InsuranceConfig, type InsurerKey } from "./insurance/index.ts";

function dataDir(): string {
  return process.env.PAKDAR_DATA_DIR || path.join(process.cwd(), "data");
}

function configPath(): string {
  return path.join(dataDir(), "insurance.json");
}

function keyPath(): string {
  return path.join(dataDir(), "insurance.key");
}

type StoredProvider = { endpoint?: string; key?: string };
type StoredFile = {
  demo?: boolean;
  providers?: Partial<Record<InsurerKey, StoredProvider>>;
};

async function getEncryptionKey(): Promise<Buffer> {
  const envKey = process.env.PAKDAR_INSURANCE_KEY || process.env.INSURANCE_ENCRYPTION_KEY;
  if (envKey) return crypto.scryptSync(envKey, "pakdar-insurance-salt", 32);
  try {
    const hex = await fs.readFile(keyPath(), "utf8");
    return Buffer.from(hex.trim(), "hex");
  } catch {
    const key = crypto.randomBytes(32);
    await fs.mkdir(dataDir(), { recursive: true });
    await fs.writeFile(keyPath(), key.toString("hex"), { encoding: "utf8", mode: 0o600 });
    return key;
  }
}

function encrypt(plain: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(":");
}

async function decryptKey(stored?: string): Promise<string> {
  if (!stored) return "";
  // پشتیبانی از کلیدهای قدیمی که رمزنگاری نشده‌اند
  if (!stored.includes(":")) return stored;
  try {
    const key = await getEncryptionKey();
    const [ivB64, tagB64, dataB64] = stored.split(":");
    const iv = Buffer.from(ivB64, "base64");
    const tag = Buffer.from(tagB64, "base64");
    const data = Buffer.from(dataB64, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const dec = Buffer.concat([decipher.update(data), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}

export async function readFullConfig(): Promise<StoredFile> {
  try {
    return JSON.parse(await fs.readFile(configPath(), "utf8")) as StoredFile;
  } catch {
    return {};
  }
}

export async function readConfig(): Promise<InsuranceConfig> {
  const stored = await readFullConfig();
  const config: InsuranceConfig = { demo: stored.demo ?? true, providers: { ...EMPTY_CONFIG.providers } };

  const demoEnv = process.env.INSURANCE_DEMO ?? process.env.PAKDAR_INSURANCE_DEMO;
  if (demoEnv !== undefined) config.demo = demoEnv === "true" || demoEnv === "1";

  for (const { key } of INSURERS) {
    const p = stored.providers?.[key];
    const envEndpoint = process.env[`INSURANCE_${key.toUpperCase()}_ENDPOINT`];
    const envKey =
      process.env[`INSURANCE_${key.toUpperCase()}_KEY`] ||
      process.env[`INSURANCE_${key.toUpperCase()}_TOKEN`];
    config.providers[key] = {
      endpoint: (envEndpoint ?? p?.endpoint ?? "").trim(),
      hasKey: Boolean(envKey) || Boolean(p?.key),
    };
  }
  return config;
}

export async function readSecrets(): Promise<Partial<Record<InsurerKey, string>>> {
  const stored = await readFullConfig();
  const secrets: Partial<Record<InsurerKey, string>> = {};
  for (const { key } of INSURERS) {
    const envKey =
      process.env[`INSURANCE_${key.toUpperCase()}_KEY`] ||
      process.env[`INSURANCE_${key.toUpperCase()}_TOKEN`];
    if (envKey) {
      secrets[key] = envKey.trim();
    } else {
      secrets[key] = await decryptKey(stored.providers?.[key]?.key);
    }
  }
  return secrets;
}

export async function saveConfig(next: {
  demo: boolean;
  provider: InsurerKey;
  endpoint: string;
  key?: string;
}): Promise<InsuranceConfig> {
  const stored = await readFullConfig();
  const providers = { ...(stored.providers ?? {}) };
  const current = providers[next.provider] ?? {};
  const encKey = await getEncryptionKey();
  let keyToStore = current.key;
  if (next.key?.trim()) {
    keyToStore = encrypt(next.key.trim(), encKey);
  }
  providers[next.provider] = {
    endpoint: next.endpoint.trim(),
    key: keyToStore,
  };
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.writeFile(
    configPath(),
    JSON.stringify({ demo: next.demo, providers }, null, 2),
    "utf8"
  );
  return readConfig();
}