// Key listener helper, run as its own Electron utility process. It only listens (never sends input)
// and tells the app when the user presses Ctrl+C. Kept apart from the busy main process because
// Windows drops a low-level hook whose process answers too slowly.
import { uIOhook, UiohookKey } from "uiohook-napi";

const port = (process as unknown as { parentPort: { postMessage(m: unknown): void } }).parentPort;
const CTRL = new Set<number>([UiohookKey.Ctrl, UiohookKey.CtrlRight]);
let ctrlDown = false; // tracked here too: the event's ctrlKey flag alone missed Ctrl+C in game
let keyCount = 0;
let ctrlCombos: string[] = []; // keycodes pressed with Ctrl held (shortcuts, not typed text), for the diagnostics log
let inventoryKey: number = UiohookKey.I; // the game's inventory key, set by the app from Settings
let treeKey: number = UiohookKey.P; // the game's passive tree key, set by the app from Settings
let watchClicks = false; // only while the inventory frames are shown (inventory open)
(process as unknown as { parentPort: { on(ev: "message", f: (e: { data: { type: string; key?: string; on?: boolean } }) => void): void } }).parentPort.on("message", (e) => {
  if (e.data.type === "watch-clicks") watchClicks = !!e.data.on;
  if ((e.data.type !== "inventory-key" && e.data.type !== "tree-key") || !e.data.key) return;
  const code = (UiohookKey as Record<string, number>)[e.data.key];
  if (code === undefined) port.postMessage({ type: `bad-${e.data.type}`, key: e.data.key });
  else if (e.data.type === "tree-key") treeKey = code;
  else inventoryKey = code;
});

const held = new Set<number>(); // keys down now: Windows repeats a held key, and one press must toggle once
uIOhook.on("keydown", (e) => {
  if (keyCount++ === 0) port.postMessage({ type: "first-key" });
  const repeat = held.has(e.keycode);
  held.add(e.keycode);
  if (CTRL.has(e.keycode)) {
    ctrlDown = true;
    return;
  }
  const ctrl = ctrlDown || e.ctrlKey;
  if (ctrl && ctrlCombos.length < 20) ctrlCombos.push(`${e.keycode}${e.ctrlKey ? "" : "(flag off)"}`);
  if (ctrl && e.keycode === UiohookKey.C) port.postMessage({ type: "ctrl-c" });
  // The inventory frames follow the inventory panel: its key (I by default) opens/closes it, Esc closes panels, Enter opens chat
  // (so a typed "i" is not the inventory key). The passive tree key switches the overlay to its map. Only these keys are passed on, never logged.
  else if (!repeat && !ctrl && !e.altKey && !e.shiftKey && !e.metaKey) {
    const ui = e.keycode === inventoryKey ? "inventory" : e.keycode === treeKey ? "tree" : e.keycode === UiohookKey.Escape ? "escape" : e.keycode === UiohookKey.Enter ? "enter" : undefined;
    if (ui) port.postMessage({ type: "ui-key", key: ui });
  }
});
// Left clicks while the inventory is open, so frames follow the items the user moves. Position only, never logged.
uIOhook.on("mousedown", (e) => {
  if (watchClicks && e.button === 1) port.postMessage({ type: "click", x: e.x, y: e.y, ctrl: ctrlDown || e.ctrlKey });
});
uIOhook.on("keyup", (e) => {
  held.delete(e.keycode);
  if (CTRL.has(e.keycode)) ctrlDown = false;
});
setInterval(() => {
  if (!keyCount) return;
  port.postMessage({ type: "stats", keys: keyCount, ctrlCombos });
  keyCount = 1; // keep "first key" from firing again
  ctrlCombos = [];
}, 30_000);
try {
  uIOhook.start();
  port.postMessage({ type: "started" });
} catch (e) {
  port.postMessage({ type: "error", message: (e as Error).message });
}
