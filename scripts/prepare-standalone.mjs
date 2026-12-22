// خروجی standalone نکست را برای اجرای محلی و بسته‌بندی دسکتاپ آماده می‌کند.
import { cp, mkdir, access } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(standalone))) {
    console.error("خروجی standalone پیدا نشد. اول «next build» را اجرا کنید.");
    process.exit(1);
  }
  await mkdir(path.join(standalone, ".next"), { recursive: true });
  await cp(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"), { recursive: true });
  if (await exists(path.join(root, "public"))) {
    await cp(path.join(root, "public"), path.join(standalone, "public"), { recursive: true });
  }
  console.log("آماده شد: .next/standalone");
}

main();
