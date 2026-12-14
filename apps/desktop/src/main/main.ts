import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, screen, shell, type Display } from "electron";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { MemoryCache, NinjaClient, type CacheEntry } from "@exile-sherpa/data";
import { APP_VERSION, Engine, sanitizePersisted, type Persisted } from "./engine";
import { LogTail, defaultLogPaths, resolveLogPath } from "./logTail";
import type { SherpaCommand } from "../shared/types";
import demoStage1 from "../../demo/guide-stage-1.txt";
import demoStage2 from "../../demo/guide-stage-2.txt";
import demoStage3 from "../../demo/guide-stage-3.txt";
import demoChar from "../../demo/character.txt";
import demoItem from "../../demo/ring-upgrade.txt";

const SCREENSHOT = process.env.SHERPA_SCREENSHOT;
const DEMO = process.env.SHERPA_DEMO === "1";
if (process.env.SHERPA_USER_DATA) app.setPath("userData", process.env.SHERPA_USER_DATA);

let win: BrowserWindow | null = null;
let overlay: BrowserWindow | null = null;
let engine: Engine;
let tail: LogTail | undefined;
let ninja: NinjaClient;
let ninjaCache: MemoryCache;
let registeredHotkey: string | undefined;
let consoleErrors = 0;

const dataDir = () => app.getPath("userData");
const statePath = () => join(dataDir(), "exile-sherpa-state.json");
const cachePath = () => join(dataDir(), "prices-cache.json");

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}
function writeJsonAtomic(path: string, data: unknown) {
  try {
    mkdirSync(dataDir(), { recursive: true });
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, JSON.stringify(data, null, 1));
    renameSync(tmp, path);
  } catch (e) {
    console.error("save failed", e);
  }
}

let saveTimer: NodeJS.Timeout | undefined;
function save(p: Persisted) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => writeJsonAtomic(statePath(), p), 300);
}

function applyWindowSettings() {
  if (!win) return;
  win.setAlwaysOnTop(engine.p.settings.alwaysOnTop, "floating");
}

function registerHotkey() {
  const key = engine.p.settings.hotkey;
  if (registeredHotkey === key) return;
  if (registeredHotkey) globalShortcut.unregister(registeredHotkey);
  registeredHotkey = undefined;
  engine.hotkeyError = undefined;
  try {
    const ok = globalShortcut.register(key, () => void handleCommand({ type: "overlay:toggle" }));
    if (ok) registeredHotkey = key;
    else engine.hotkeyError = `Could not register ${key}; another program may be using it.`;
  } catch {
    engine.hotkeyError = `"${key}" is not a valid shortcut.`;
  }
}

// ---- Overlay add-on: a small, click-through, always-on-top window that only shows text from the app.
const OVERLAY_W = 260;
const OVERLAY_H = 340; // fixed: the card is clamped inside, so it never grows down over the game

function overlayDisplay(): Display {
  const id = engine.p.settings.overlay.display;
  return screen.getAllDisplays().find((d) => String(d.id) === id) ?? screen.getPrimaryDisplay();
}

function overlayPosition(): { x: number; y: number } {
  const d = overlayDisplay();
  const wa = d.workArea;
  const saved = engine.p.settings.overlay.positions[String(d.id)];
  // Default: top edge, a quarter in from the left (clear of the boss bar and the minimap).
  const p = saved ?? { x: wa.x + Math.round(wa.width / 4) - OVERLAY_W / 2, y: wa.y + 8 };
  return {
    x: Math.min(Math.max(p.x, wa.x), wa.x + wa.width - OVERLAY_W),
    y: Math.min(Math.max(p.y, wa.y), wa.y + wa.height - 40),
  };
}

function createOverlay() {
  const p = overlayPosition();
  overlay = new BrowserWindow({
    ...p,
    width: OVERLAY_W,
    height: OVERLAY_H,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false, // never takes focus from the game
    alwaysOnTop: true,
    show: false,
    title: "Exile Sherpa overlay",
    webPreferences: { preload: join(__dirname, "../preload/preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  overlay.setAlwaysOnTop(true, "screen-saver");
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  overlay.webContents.on("will-navigate", (e) => e.preventDefault());
  overlay.webContents.on("console-message", (details: any, ...legacy: any[]) => {
    const level = details?.level ?? legacy[0];
    if (level === "error" || level === 3) consoleErrors++;
    console.log(`[overlay:${level}] ${details?.message ?? legacy[1]}`);
  });
  overlay.once("ready-to-show", () => overlay?.showInactive());
  overlay.on("closed", () => (overlay = null));
  void overlay.loadFile(join(__dirname, "../renderer/overlay.html"));
}

function syncOverlay() {
  if (!engine.p.settings.overlay.enabled) return overlay?.hide();
  if (!overlay) return createOverlay();
  if (!overlay.isVisible()) overlay.showInactive();
}

function saveOverlayPosition() {
  if (!overlay) return;
  const b = overlay.getBounds();
  const id = String(screen.getDisplayMatching(b).id);
  const o = engine.p.settings.overlay;
  engine.command({ type: "settings:update", settings: { overlay: { ...o, display: id, positions: { ...o.positions, [id]: { x: b.x, y: b.y } } } } });
}

function startLogTail() {
  tail?.stop();
  tail = undefined;
  engine.resetLog();
  const path = resolveLogPath(engine.p.settings.clientTxtPath);
  engine.setLogInfo({ path: path ?? (engine.p.settings.clientTxtPath || undefined), found: !!path });
  if (!path) return;
  try {
    tail = new LogTail(path, (ev, live) => engine.onLogEvents(ev, live));
    tail.start();
  } catch (e) {
    engine.setLogInfo({ found: false });
    console.error("Client.txt tail failed", e);
  }
}

async function refreshPrices() {
  ninja = new NinjaClient({
    fetch: (url, init) => fetch(url, init) as any,
    cache: ninjaCache,
    userAgent: `ExileSherpa/${APP_VERSION} (personal desktop tool)`,
    offline: engine.p.settings.offline,
  });
  const p = await ninja.prices(engine.p.settings.league);
  writeJsonAtomic(cachePath(), ninjaCache.toJSON());
  engine.setPrices(p);
}

let lastClip: string | undefined;
let clipBusy = false;
// Electron 45's clipboard API is promise-based (W3C style).
async function readClipboard(): Promise<string> {
  try {
    return String((await clipboard.readText()) ?? "");
  } catch {
    return "";
  }
}
async function pollClipboard() {
  if (clipBusy) return;
  clipBusy = true;
  const text = await readClipboard();
  clipBusy = false;
  if (lastClip === undefined) {
    lastClip = text; // ignore whatever was on the clipboard at startup
    return;
  }
  if (text === lastClip) return;
  lastClip = text;
  const kind = engine.onClipboard(text);
  // Copied while playing: the overlay shows the verdict; without it, bring the main window up (no focus).
  if (kind !== "ignored" && win && !win.isVisible() && !engine.p.settings.overlay.enabled) win.showInactive();
}

async function handleCommand(cmd: SherpaCommand) {
  const before = { ...engine.p.settings };
  switch (cmd.type) {
    case "demo:load":
      loadDemo();
      return;
    case "prices:refresh":
      await refreshPrices();
      return;
    case "window:hide":
      win?.hide();
      return;
    case "overlay:toggle":
      engine.command({ type: "settings:update", settings: { overlay: { ...engine.p.settings.overlay, enabled: !engine.p.settings.overlay.enabled } } });
      break;
    case "overlay:hover":
      overlay?.setIgnoreMouseEvents(!cmd.over, { forward: true });
      return;
    case "overlay:move":
      if (Number.isFinite(cmd.x) && Number.isFinite(cmd.y)) overlay?.setPosition(Math.round(cmd.x), Math.round(cmd.y));
      return;
    case "overlay:moved":
      saveOverlayPosition();
      break;
    case "overlay:reset": {
      const o = engine.p.settings.overlay;
      const id = String(overlayDisplay().id);
      const { [id]: _drop, ...rest } = o.positions;
      engine.command({ type: "settings:update", settings: { overlay: { ...o, positions: rest } } });
      const p = overlayPosition();
      overlay?.setPosition(p.x, p.y);
      break;
    }
    case "logpath:browse": {
      const r = await dialog.showOpenDialog(win!, { title: "Select Client.txt", filters: [{ name: "Client.txt", extensions: ["txt"] }], properties: ["openFile"] });
      if (!r.canceled && r.filePaths[0]) engine.command({ type: "settings:update", settings: { clientTxtPath: r.filePaths[0] } });
      break;
    }
    default:
      engine.command(cmd);
  }
  const after = engine.p.settings;
  if (after.hotkey !== before.hotkey) registerHotkey();
  if (after.alwaysOnTop !== before.alwaysOnTop) applyWindowSettings();
  if (after.overlay.enabled !== before.overlay.enabled) syncOverlay();
  if (after.clientTxtPath !== before.clientTxtPath) startLogTail();
  if (after.league !== before.league || after.offline !== before.offline) void refreshPrices();
  engine.emit();
}

function loadDemo() {
  engine.command({ type: "guide:clear" });
  engine.command({ type: "guide:rename", name: "Demo: Lightning Arrow Deadeye (synthetic)" });
  engine.useCode(demoStage1, "stage", "Act 1-3 leveling");
  engine.useCode(demoStage2, "stage", "Campaign end / early maps");
  engine.useCode(demoStage3, "stage", "Endgame");
  engine.useCode(demoChar, "character");
  engine.checkItem(demoItem);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1040,
    height: 860,
    minWidth: 720,
    minHeight: 600,
    title: "Exile Sherpa",
    backgroundColor: "#14161a",
    useContentSize: true,
    alwaysOnTop: engine.p.settings.alwaysOnTop,
    autoHideMenuBar: true,
    // Window and taskbar icon. The .exe file icon itself stays Electron's default (no executable editing).
    icon: join(__dirname, "../icons", process.platform === "win32" ? "icon.ico" : "icon-256.png"),
    show: true,
    webPreferences: {
      preload: join(__dirname, "../preload/preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenu(null);
  win.on("closed", () => {
    win = null;
    app.quit(); // the overlay alone must not keep the app running
  });
  applyWindowSettings();
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) engine.command({ type: "open:url", url });
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.on("console-message", (details: any, ...legacy: any[]) => {
    // Electron 35+: details object; older: (event, level, message)
    const level = details?.level ?? legacy[0];
    const message = details?.message ?? legacy[1];
    const isError = level === "error" || level === 3;
    if (isError) consoleErrors++;
    console.log(`[renderer:${level}] ${message}`);
  });
  win.webContents.on("preload-error", (_e, p, err) => {
    consoleErrors++;
    console.log(`[preload-error] ${p} ${err}`);
  });
  win.webContents.on("render-process-gone", (_e, d) => {
    consoleErrors++;
    console.log(`[render-process-gone] ${d.reason}`);
  });
  void win.loadFile(join(__dirname, "../renderer/index.html"), process.env.SHERPA_TAB ? { query: { tab: process.env.SHERPA_TAB } } : undefined);

  if (SCREENSHOT) {
    win.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        const img = await win!.webContents.capturePage();
        writeFileSync(SCREENSHOT, img.toPNG());
        console.log(`[screenshot] saved ${SCREENSHOT}; console errors: ${consoleErrors}`);
        app.exit(consoleErrors > 0 ? 2 : 0);
      }, Number(process.env.SHERPA_SCREENSHOT_DELAY ?? 2500));
    });
  }
}

const gotLock = SCREENSHOT ? true : app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on("second-instance", () => {
  win?.show();
  win?.focus();
});

if (process.platform === "win32") app.setAppUserModelId("app.exilesherpa.desktop");

app.whenReady().then(() => {
  engine = new Engine(sanitizePersisted(readJson(statePath())), {
    save,
    emit: (s) => {
      win?.webContents.send("sherpa:state", s);
      overlay?.webContents.send("sherpa:state", s);
    },
    openUrl: (url) => void shell.openExternal(url),
    defaultLogPaths: defaultLogPaths(),
  });
  ninjaCache = MemoryCache.from(readJson(cachePath()) as Record<string, CacheEntry> | undefined);
  ipcMain.handle("sherpa:state", () => engine.view());
  ipcMain.handle("sherpa:cmd", (_e, cmd: SherpaCommand) => handleCommand(cmd));
  createWindow();
  if (!SCREENSHOT) syncOverlay();
  registerHotkey();
  startLogTail();
  if (DEMO) loadDemo();
  void pollClipboard();
  setInterval(() => void pollClipboard(), 400);
  if (process.env.SHERPA_SELFTEST_CLIPBOARD) {
    // Self-test for CI/xvfb: put a PoB code, then an item on the real clipboard and let the watcher pick them up.
    setTimeout(() => void clipboard.writeText(demoStage2), 800);
    setTimeout(() => void engine.command({ type: "pob:use", as: "stage", label: "From clipboard" }), 1400);
    setTimeout(() => void clipboard.writeText(demoChar), 1600);
    setTimeout(() => void engine.command({ type: "pob:use", as: "character" }), 2200);
    setTimeout(() => void clipboard.writeText(demoItem), 2400);
  }
  void refreshPrices();
  setInterval(() => void refreshPrices(), 10 * 60 * 1000 + 5000);
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  tail?.stop();
  if (saveTimer) {
    clearTimeout(saveTimer);
    writeJsonAtomic(statePath(), engine.p);
  }
});
app.on("window-all-closed", () => app.quit());
