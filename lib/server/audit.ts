import { promises as fs } from "fs";
import path from "path";
import { dataDir } from "./paths";

/** یک سطر از دفتر فعالیت: چه کسی، کِی، چه چیزی را تغییر داد. */
export type AuditEntry = {
  at: string;
  username: string;
  name: string;
  role: string;
  text: string;
};

const FILE = "audit.log";
const MAX_LINES = 5000;

export async function appendAudit(entry: AuditEntry): Promise<void> {
  try {
    await fs.mkdir(dataDir(), { recursive: true });
    await fs.appendFile(path.join(dataDir(), FILE), JSON.stringify(entry) + "\n", "utf8");
    const raw = await fs.readFile(path.join(dataDir(), FILE), "utf8");
    const lines = raw.split("\n").filter(Boolean);
    if (lines.length > MAX_LINES) {
      await fs.writeFile(path.join(dataDir(), FILE), lines.slice(-MAX_LINES / 2).join("\n") + "\n", "utf8");
    }
  } catch {
    /* ثبت لاگ نباید ذخیره داده را متوقف کند */
  }
}

export async function readAudit(limit = 200): Promise<AuditEntry[]> {
  try {
    const raw = await fs.readFile(path.join(dataDir(), FILE), "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .slice(-limit)
      .reverse()
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as AuditEntry];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}
