// اجرای سرور درمانگاه برای شبکه داخلی و نمایش نشانی کامپیوترهای دیگر.
import { networkInterfaces } from "node:os";
import { spawn } from "node:child_process";

const port = process.env.PORT || "3000";

const addresses = [];
for (const list of Object.values(networkInterfaces())) {
  for (const item of list ?? []) {
    if (item.family === "IPv4" && !item.internal) addresses.push(item.address);
  }
}

console.log("\nدرمانگاه پاکدار — سرور شبکه داخلی");
console.log(`روی همین کامپیوتر: http://127.0.0.1:${port}`);
for (const address of addresses) console.log(`روی کامپیوترهای دیگر: http://${address}:${port}`);
console.log("این پنجره را باز نگه دارید. برای پایان، Ctrl+C را بزنید.\n");

const child = spawn("npx", ["next", "start", "-H", "0.0.0.0", "-p", port], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

const stop = () => {
  child.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
