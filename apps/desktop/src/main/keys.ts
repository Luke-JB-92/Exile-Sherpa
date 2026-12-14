// Key listener helper, run as its own Electron utility process. It only listens (never sends input)
// and tells the app when the user presses Ctrl+C. Kept apart from the busy main process because
// Windows drops a low-level hook whose process answers too slowly.
import { uIOhook, UiohookKey } from "uiohook-napi";

const port = (process as unknown as { parentPort: { postMessage(m: unknown): void } }).parentPort;
let first = true;
uIOhook.on("keydown", (e) => {
  if (first) {
    first = false;
    port.postMessage({ type: "first-key" });
  }
  if (e.keycode === UiohookKey.C && e.ctrlKey) port.postMessage({ type: "ctrl-c" });
});
try {
  uIOhook.start();
  port.postMessage({ type: "started" });
} catch (e) {
  port.postMessage({ type: "error", message: (e as Error).message });
}
