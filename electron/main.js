/**
 * پنجره دسکتاپ درمانگاه پاکدار.
 * یک کامپیوتر سرور است و داده را نگه می‌دارد؛ بقیه با نشانی شبکه به همان سرور وصل می‌شوند.
 */
const { app, BrowserWindow, shell, dialog, ipcMain, session } = require("electron");
const path = require("path");
const net = require("net");
const os = require("os");
const fs = require("fs");
const { spawn } = require("child_process");

const PORTS = [3000, 3010, 3020, 3030];
const LOG = [];
let server = null;
let win = null;
let mode = "server";
let serverUrl = "";
let lan = [];

function log(line) {
  LOG.push(line);
  if (LOG.length > 200) LOG.shift();
}

function configFile() {
  return path.join(app.getPath("userData"), "server.json");
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configFile(), "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(data) {
  fs.mkdirSync(path.dirname(configFile()), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(data, null, 2), "utf8");
}

function lanUrls(port) {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list ?? []) {
      if (item.family === "IPv4" && !item.internal) {
        out.push({ address: item.address, url: `http://${item.address}:${port}` });
      }
    }
  }
  return out;
}

function tryPort(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "0.0.0.0");
  });
}

function waitForServer(port, timeoutMs = 30000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) reject(new Error("زمان راه‌اندازی سرور تمام شد."));
        else setTimeout(attempt, 300);
      });
    };
    attempt();
  });
}

function serverRoot() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "app")
    : path.join(__dirname, "..", ".next", "standalone");
}

async function startServer() {
  const root = serverRoot();
  const port = (await Promise.all(PORTS.map(async (p) => ((await tryPort(p)) ? p : 0)))).find((p) => p > 0);
  if (!port) throw new Error("هیچ پورت آزادی برای سرور پیدا نشد.");

  server = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "0.0.0.0",
      PAKDAR_DATA_DIR: app.getPath("userData"),
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (d) => log(String(d)));
  server.stderr.on("data", (d) => log(String(d)));
  server.on("exit", (code) => log(`server exited: ${code}`));
  await waitForServer(port);
  lan = lanUrls(port);
  return { url: `http://127.0.0.1:${port}/`, lan };
}

async function createWindow(url) {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: "#f6f8fb",
    title: "درمانگاه پاکدار",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once("ready-to-show", () => {
    win.maximize();
    win.show();
  });
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith("http")) shell.openExternal(target);
    return { action: "deny" };
  });
  await win.loadURL(url);
}

ipcMain.handle("desktop:info", () => ({ mode, serverUrl, lan }));

ipcMain.handle("desktop:setServer", (_event, url) => {
  if (typeof url !== "string" || !/^https?:\/\//.test(url)) return false;
  writeConfig({ serverUrl: url.replace(/\/$/, "") });
  app.relaunch();
  app.exit(0);
  return true;
});

ipcMain.handle("desktop:useLocal", () => {
  writeConfig({});
  app.relaunch();
  app.exit(0);
  return true;
});

if (!app.requestSingleInstanceLock()) {
  // برنامه از قبل باز است؛ کاربر باید به همان پنجره برگردد
  dialog.showErrorBox(
    "برنامه فعال دارید",
    "برنامه «درمانگاه پاکدار» از قبل روی این کامپیوتر باز است. به پنجره باز برنامه برگردید."
  );
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const config = readConfig();
      if (typeof config.serverUrl === "string" && /^https?:\/\//.test(config.serverUrl)) {
        mode = "client";
        serverUrl = config.serverUrl.replace(/\/$/, "");
        await createWindow(serverUrl);
      } else {
        mode = "server";
        const local = await startServer();
        serverUrl = local.url;
        await createWindow(serverUrl);
      }
    } catch (e) {
      dialog.showErrorBox(
        "اجرای درمانگاه پاکدار ممکن نشد",
        `${e.message}\n\nاول «npm run build:desktop» را اجرا کنید.`
      );
      app.quit();
    }
  });

  app.on("window-all-closed", () => {
    // با بستن پنجره، کوکی نشست پاک می‌شود تا اجرای بعدی دوباره ورود بخواهد.
    session.defaultSession
      .clearStorageData({ storages: ["cookies"] })
      .catch(() => undefined)
      .finally(() => app.quit());
  });
  app.on("before-quit", () => {
    if (server && !server.killed) server.kill();
  });
}
