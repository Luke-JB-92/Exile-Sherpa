import type { ViewState } from "../shared/types";

export interface OverlayText {
  /** e.g. "2 gaps" (doll slots off target); empty when none. */
  gaps: string;
  /** The one-line view: the best next step. */
  next: string;
  /** "Lv 4 · Campaign" */
  who: string;
  /** The expanded panel: up to three blocks, side by side when wide, stacked when narrow. */
  cols: { label: string; text: string; sub?: string; tone?: string }[];
  /** The last copied item for the one-line view. */
  last?: { text: string; tone: string };
  /** Gear check or inventory marking in progress. */
  notice?: { title: string; text: string; more: string };
}

const KIND: Record<string, [string, string]> = { Equip: ["EQUIP", "green"], Sell: ["SELL", "yellow"], "Craft base": ["CRAFT", "blue"], Salvage: ["SALVAGE", "salvage"], Keep: ["KEEP", "blue"] };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const keyLabel = (k: string) => k.replace("CommandOrControl", "Ctrl");

/** What the in-game overlay shows, derived from the app state only. */
export function overlayText(s: ViewState): OverlayText {
  const acts = s.ranking?.activities ?? [];
  const gear = s.ranking?.gear ?? [];
  const n = (s.doll ?? []).filter((d) => d.state !== "ok").length; // gear slots that need work, as on the doll
  const gc = s.gearCheck;
  const cols: OverlayText["cols"] = [];
  if (acts[0]) cols.push({ label: "Do next", text: acts[0].title, sub: acts[0].how ?? (acts[1] && `Then: ${acts[1].title}`) });
  if (gear[0]) cols.push({ label: "Upgrade", text: gear[0].title, sub: gear[1] && `Then: ${gear[1].title}` });
  let last: OverlayText["last"];
  const v = s.verdict;
  if (v) {
    const [kind, tone] = KIND[v.verdict];
    const why = v.reasons.find((r) => r.startsWith("+") || r.startsWith("-"))?.replace(/^[+-]\s*/, "");
    const item = `${kind} · ${v.itemName}${v.verdict === "Equip" && v.slot ? ` → ${v.slot}` : ""}`;
    cols.push({ label: "Last item", text: item, sub: why, tone });
    last = { text: item, tone };
  }
  const level = s.character?.liveLevel ?? s.character?.codeLevel;
  const who = [level && `Lv ${level}`, s.stage?.label].filter(Boolean).join(" · ");
  const cal = s.frames.calibrating;
  const fk = keyLabel(s.settings.framesHotkey);
  const notice: OverlayText["notice"] = cal
    ? { title: "Mark inventory", text: `Point at the ${cal === 1 ? "top-left" : "bottom-right"} corner of the inventory grid`, more: `then press ${fk}` }
    : gc.active
      ? { title: "Gear check", text: gc.captured.length ? `Recorded: ${gc.captured.join(", ")}` : "Hover each equipped item and press Ctrl+C", more: `${keyLabel(s.settings.gearHotkey)} when done` }
      : undefined;
  const next = cal ? `${notice!.text}, ${notice!.more}` : !s.ranking ? "Load your guide and character in the app" : (acts[0]?.title ?? gear[0]?.title ?? "Stage done: on track");
  return {
    gaps: n ? plural(n, "gap") : "",
    next,
    who,
    cols,
    last,
    notice,
  };
}
