// Key listener helper, run as its own Electron utility process. It only listens (never sends input)
// and tells the app when the user presses Ctrl+C. Kept apart from the busy main process because
// Windows drops a low-level hook whose process answers too slowly.
import { uIOhook, UiohookKey } from "uiohook-napi";

const port = (process as unknown as { parentPort: { postMessage(m: unknown): void } }).parentPort;
const CTRL = new Set<number>([UiohookKey.Ctrl, UiohookKey.CtrlRight]);
let ctrlDown = false; // tracked here too: the event's ctrlKey flag alone missed Ctrl+C in game
let keyCount = 0;
let ctrlCombos: string[] = []; // keycodes pressed with Ctrl held (shortcuts, not typed text), for the diagnostics log

uIOhook.on("keydown", (e) => {
  if (keyCount++ === 0) port.postMessage({ type: "first-key" });
  if (CTRL.has(e.keycode)) {
    ctrlDown = true;
    return;
  }
  const ctrl = ctrlDown || e.ctrlKey;
  if (ctrl && ctrlCombos.length < 20) ctrlCombos.push(`${e.keycode}${e.ctrlKey ? "" : "(flag off)"}`);
  if (ctrl && e.keycode === UiohookKey.C) port.postMessage({ type: "ctrl-c" });
});
uIOhook.on("keyup", (e) => {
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
