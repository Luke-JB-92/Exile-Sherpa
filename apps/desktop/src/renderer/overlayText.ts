import type { ViewState } from "../shared/types";

export interface OverlayItem {
  /** "EQUIP", "SALVAGE", ... */
  kind: string;
  /** "Storm Spiral → Ring 2" */
  name: string;
  /** The first + or - reason, without its sign. */
  why?: string;
  tone: string;
}

export interface OverlayText {
  /** e.g. "2 gaps" (doll slots off target); empty when none. */
  gaps: string;
  /** The one-line view: the best next step, short. */
  next: string;
  /** "Lv 4 · Campaign" */
  who: string;
  /** In town since the last refresh: "Save in PoB (Ctrl+S)" and, when behind, "PoB is Lv 14". */
  town?: { text: string; more?: string };
  /** The last copied item, for the item pill (the main process shows it for 15 s after each copy). */
  item?: OverlayItem;
  /** Guide steps, one short line each with an optional detail line. */
  rows: { label: string; text: string; sub?: string }[];
  /** Gear check or inventory marking in progress. */
  notice?: { title: string; text: string; more: string };
}




const KIND: Record<string, [string, string]> = { Equip: ["EQUIP", "green"], Sell: ["SELL", "yellow"], "Craft base": ["CRAFT", "blue"], Salvage: ["SALVAGE", "salvage"], Disenchant: ["DISENCHANT", "salvage"], Vendor: ["VENDOR", "salvage"], Keep: ["KEEP", "blue"] };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const keyLabel = (k: string) => k.replace("CommandOrControl", "Ctrl");

/**
 * The app's step titles, shortened for the overlay: "Ascendancy trial: 2 points behind guide stage "Campaign"" →
 * "Ascendancy trial · 2 points behind"; "Weapon 1: no skill levels, no increased Physical Damage +1 more" →
 * "Weapon 1 · needs skill levels, increased Physical Damage +1".
 */
export function shortStep(title: string): string {
  let t = title
    .replace(/ (?:of |for )?guide stage "[^"]*"/g, "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/ \+(\d+) more\b/g, " +$1")
    .replace(/; /g, ", ");
  const m = t.match(/^([^:]{1,32}): (.*)$/);
  if (m) {
    const rest = /^no /.test(m[2]) ? `needs ${m[2].replace(/\bno /g, "")}` : m[2];
    t = `${m[1]} · ${rest}`;
  }
  return t;
}
/** First clause of a "how" line: "Run the Trial of the Sekhemas or the Trial of Chaos, then take ..." → up to the comma. */
const firstClause = (s?: string) => s?.replace(/\s*\([^)]*\)?/g, "").split(/[,.;:]\s/)[0].replace(/\.$/, "");

/** What the in-game overlay shows, derived from the app state only. */
export function overlayText(s: ViewState): OverlayText {
  const acts = s.ranking?.activities ?? [];
  const gear = s.ranking?.gear ?? [];
  const n = (s.doll ?? []).filter((d) => d.state !== "ok").length; // gear slots that need work, as on the doll
  const gc = s.gearCheck;
  const rows: OverlayText["rows"] = [];
  if (acts[0]) rows.push({ label: "Next", text: shortStep(acts[0].title), sub: firstClause(acts[0].how) ?? (acts[1] && `then ${shortStep(acts[1].title)}`) });
  if (gear[0]) rows.push({ label: "Upgrade", text: shortStep(gear[0].title), sub: gear[1] && `then ${shortStep(gear[1].title)}` });
  const tr = s.trail;
  const step = tr?.steps[tr.next];
  if (tr && step) rows.push({ label: "Passive", text: `Next node: ${step.name}`, sub: tr.unspent ? `${tr.unspent} to spend` : tr.steps[tr.next + 1] && `then ${tr.steps[tr.next + 1].name}` });
  let item: OverlayText["item"];
  const v = s.verdict;
  if (v) {
    const [kind, tone] = KIND[v.verdict];
    const why = v.reasons.find((r) => r.startsWith("+") || r.startsWith("-"))?.replace(/^[+-]\s*/, "");
    item = { kind, tone, name: `${v.itemName}${v.verdict === "Equip" && v.slot ? ` → ${v.slot}` : ""}`, why };
  }
  const town = s.town && {
    text: s.town.viaFile ? "In town: save in PoB (Ctrl+S)" : "In town: refresh your PoB code",
    more: s.town.pobLevel ? `PoB is Lv ${s.town.pobLevel}` : undefined,
  };
  const level = s.character?.liveLevel ?? s.character?.codeLevel;
  const who = [level && `Lv ${level}`, s.stage?.label].filter(Boolean).join(" · ");
  const cal = s.frames.calibrating;
  const fk = keyLabel(s.settings.framesHotkey);
  const notice: OverlayText["notice"] = cal
    ? { title: "Mark inventory", text: `Point at the ${cal === 1 ? "top-left" : "bottom-right"} corner of the inventory grid`, more: `then press ${fk}` }
    : gc.active
      ? { title: "Gear check", text: gc.captured.length ? `Recorded: ${gc.captured.join(", ")}` : "Hover each equipped item and press Ctrl+C", more: `${keyLabel(s.settings.gearHotkey)} when done` }
      : undefined;
  const next = cal ? `${notice!.text}, ${notice!.more}` : !s.ranking ? "Load your guide and character in the app" : (rows[0]?.text ?? "Stage done: on track");
  return { gaps: n ? plural(n, "gap") : "", next, who, town, item, rows, notice };
}
