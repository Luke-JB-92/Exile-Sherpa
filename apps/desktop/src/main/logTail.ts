// Tails Path of Exile 2's Client.txt by polling its size. Read-only.
import { existsSync, openSync, readSync, closeSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseLogChunk, type LogEvent } from "@exile-sherpa/core";

export function defaultLogPaths(): string[] {
  const pf86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";
  const pf = process.env["ProgramFiles"] ?? "C:\\Program Files";
  const out = [
    join(pf86, "Grinding Gear Games", "Path of Exile 2", "logs", "Client.txt"),
    join(pf86, "Steam", "steamapps", "common", "Path of Exile 2", "logs", "Client.txt"),
    "C:\\SteamLibrary\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
    "D:\\SteamLibrary\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
    "E:\\SteamLibrary\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
    join(pf, "Epic Games", "PathOfExile2", "logs", "Client.txt"),
  ];
  if (process.platform !== "win32") {
    const home = process.env.HOME ?? "";
    out.push(join(home, ".steam/root/steamapps/common/Path of Exile 2/logs/Client.txt"));
  }
  return out;
}

export function resolveLogPath(configured: string): string | undefined {
  if (configured.trim()) return existsSync(configured.trim()) ? configured.trim() : undefined;
  return defaultLogPaths().find((p) => existsSync(p));
}

const HISTORY_BYTES = 8 * 1024 * 1024;

function readRange(path: string, start: number, end: number): string {
  const fd = openSync(path, "r");
  try {
    const len = end - start;
    const buf = Buffer.alloc(len);
    let read = 0;
    while (read < len) {
      const n = readSync(fd, buf, read, len - read, start + read);
      if (n <= 0) break;
      read += n;
    }
    return buf.subarray(0, read).toString("utf8");
  } finally {
    closeSync(fd);
  }
}

export class LogTail {
  private offset = 0;
  private timer?: NodeJS.Timeout;
  private partial = "";

  constructor(
    private path: string,
    private onEvents: (events: LogEvent[], live: boolean) => void,
    private intervalMs = 1000,
  ) {}

  /** Reads recent history (last 8 MB), then polls for new lines. */
  start() {
    const size = statSync(this.path).size;
    const from = Math.max(0, size - HISTORY_BYTES);
    let text = readRange(this.path, from, size);
    if (from > 0) text = text.slice(text.indexOf("\n") + 1); // drop the cut first line
    this.offset = size;
    this.onEvents(parseLogChunk(text), false);
    this.timer = setInterval(() => this.poll(), this.intervalMs);
  }

  poll() {
    let size: number;
    try {
      size = statSync(this.path).size;
    } catch {
      return;
    }
    if (size < this.offset) this.offset = 0; // file was truncated or replaced
    if (size === this.offset) return;
    const text = this.partial + readRange(this.path, this.offset, size);
    this.offset = size;
    const lastNl = text.lastIndexOf("\n");
    this.partial = lastNl >= 0 ? text.slice(lastNl + 1) : text;
    const complete = lastNl >= 0 ? text.slice(0, lastNl) : "";
    if (complete) {
      const ev = parseLogChunk(complete);
      if (ev.length) this.onEvents(ev, true);
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
}
