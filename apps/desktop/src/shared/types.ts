// Types shared by main, preload and renderer. Type-only: no runtime imports.
import type { DollSlot, Recommendation, Thresholds, Verdict } from "@exile-sherpa/core";

export interface Settings {
  league: string;
  /** Empty: auto-detect from the default Steam, standalone and Epic paths. */
  clientTxtPath: string;
  hotkey: string;
  alwaysOnTop: boolean;
  offline: boolean;
  clipboardWatch: boolean;
  stageOverride: string | null;
  thresholds: Thresholds;
  overlay: OverlaySettings;
}

export interface OverlaySettings {
  enabled: boolean;
  /** Show the card under the pill. */
  card: boolean;
  /** Saved position per display id; display is the one it was last on. */
  positions: Record<string, { x: number; y: number }>;
  display?: string;
}

export interface StageView {
  id: string;
  label: string;
  level: number;
  content?: string;
  source?: "pob" | "maxroll";
  summary: string;
}

export interface ViewState {
  version: string;
  settings: Settings;
  guide: { name: string; stages: StageView[] };
  stage?: { id: string; label: string; auto: boolean };
  character?: { summary: string; codeLevel: number; liveLevel?: number };
  /** Ranked lists, best first (the main window shows the top 3). */
  ranking?: { activities: Recommendation[]; gear: Recommendation[] };
  /** The 3x3 gear doll, when a character and a guide stage are loaded. */
  doll?: DollSlot[];
  pendingPob?: { summary: string };
  verdict?: Verdict & { itemName: string; at: number };
  /** Last copied items' verdicts, newest first (max 4). */
  recentVerdicts: (Verdict & { itemName: string; at: number })[];
  hint?: string;
  log: { path?: string; found: boolean; activeChar?: string; lastZone?: string };
  prices: { status: "ok" | "stale" | "offline" | "none"; fetchedAt?: number; count: number };
  hotkeyError?: string;
  errors: string[];
  knownLeagues: string[];
  defaultLogPaths: string[];
}

export type SherpaCommand =
  | { type: "pob:use"; as: "character" | "stage"; code?: string; label?: string }
  | { type: "pob:dismiss" }
  | { type: "stage:update"; id: string; label?: string; level?: number; content?: string }
  | { type: "stage:remove"; id: string }
  | { type: "guide:rename"; name: string }
  | { type: "guide:clear" }
  | { type: "guide:import"; files: { name: string; text: string }[] }
  | { type: "character:clear" }
  | { type: "settings:update"; settings: Partial<Settings> }
  | { type: "item:check"; text: string }
  | { type: "verdict:dismiss" }
  | { type: "hint:dismiss" }
  | { type: "prices:refresh" }
  | { type: "demo:load" }
  | { type: "logpath:browse" }
  | { type: "open:url"; url: string }
  | { type: "window:hide" }
  | { type: "overlay:toggle" }
  | { type: "overlay:hover"; over: boolean }
  | { type: "overlay:move"; x: number; y: number }
  | { type: "overlay:moved" }
  | { type: "overlay:reset" };

export interface SherpaApi {
  getState(): Promise<ViewState>;
  send(cmd: SherpaCommand): Promise<void>;
  onState(cb: (s: ViewState) => void): () => void;
}
