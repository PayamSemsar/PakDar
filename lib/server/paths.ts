import { promises as fs } from "fs";
import path from "path";

/** پوشه داده‌های محلی سرور درمانگاه (روی کامپیوتری که نقش سرور دارد). */
export function dataDir(): string {
  return process.env.PAKDAR_DATA_DIR || path.join(process.cwd(), "data");
}

export function dataPath(name: string): string {
  return path.join(dataDir(), name);
}

export async function readJson<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(dataPath(name), "utf8")) as T;
  } catch {
    return null;
  }
}

export async function writeJson(name: string, value: unknown): Promise<void> {
  await fs.mkdir(dataDir(), { recursive: true });
  const target = dataPath(name);
  const tmp = `${target}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(tmp, target);
}
