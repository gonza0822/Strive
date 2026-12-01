const { app, BrowserWindow, shell } = require("electron");
const fs = require("fs");
const path = require("path");

const DEV_URL = process.env.AUTH_URL || "http://localhost:3000";
const OAUTH_HOSTS = new Set(["accounts.google.com", "oauth2.googleapis.com", "www.googleapis.com"]);

/** Public address baked in at package time. Dev uses the local site. */
function appUrl() {
  if (!app.isPackaged) return DEV_URL;
  const file = path.join(__dirname, "app-config.json");
  const raw = fs.readFileSync(file, "utf8");
  const parsed = JSON.parse(raw);
  const url = typeof parsed.appUrl === "string" ? parsed.appUrl.trim() : "";
  if (!url || /localhost|127\.0\.0\.1/i.test(url)) {
    throw new Error("APP_URL must be the public site");
  }
  return url;
}

/** Same site, or the Google sign-in hosts. Anything else opens outside the window. */
function staysInWindow(target, home) {
  const next = new URL(target);
  const base = new URL(home);
  if (next.origin === base.origin) return true;
  return OAUTH_HOSTS.has(next.hostname);
}

/** Opens the published site. Business logic stays on that site. */
function createWindow() {
  const home = appUrl();
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (staysInWindow(url, home)) return;
    event.preventDefault();
    shell.openExternal(url);
  });

  win.loadURL(home);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
