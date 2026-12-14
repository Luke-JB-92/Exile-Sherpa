import type { ViewState } from "../shared/types";

export interface OverlayText {
  /** Red chip, e.g. "2 gaps" (doll slots off target); empty when none. */
  gaps: string;
  /** The pill's one line: the best next step, no "Next:" prefix. */
  next: string;
  rows: { label: string; text: string; more?: string; tone?: string }[];
  /** Shortcut reminder at the bottom of the card. */
  keys: string;
  /** Docked layout: "Lv 4 · Campaign", up to three columns, and the last item for the one-line view. */
  who: string;
  cols: { label: string; text: string; sub?: string; tone?: string }[];
  last?: { text: string; tone: string };
}

const KIND: Record<string, [string, string]> = { Equip: ["EQUIP", "green"], Sell: ["SELL", "yellow"], "Craft base": ["CRAFT", "blue"], Salvage: ["SALVAGE", "salvage"] };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const key = (k: string) => k.replace("CommandOrControl", "Ctrl");

/** What the in-game overlay shows, derived from the app state only. */
export function overlayText(s: ViewState): OverlayText {
  const acts = s.ranking?.activities ?? [];
  const gear = s.ranking?.gear ?? [];
  const n = (s.doll ?? []).filter((d) => d.state !== "ok").length; // gear slots that need work, as on the doll
  const rows: OverlayText["rows"] = [];
  const gc = s.gearCheck;
  if (gc.active)
    rows.push({
      label: "GEAR CHECK",
      tone: "gold",
      text: gc.captured.length ? `Recorded: ${gc.captured.join(", ")}` : "Hover each equipped item and press Ctrl+C",
      more: `${key(s.settings.gearHotkey)} when done`,
    });
  if (acts[0]?.how) rows.push({ label: "HOW", text: acts[0].how });
  gear.slice(0, 2).forEach((g, i) =>
    rows.push({ label: i ? "THEN UPGRADE" : "UPGRADE", text: g.title, more: i === 1 && gear.length > 2 ? `+${plural(gear.length - 2, "more upgrade")} in the app` : undefined }),
  );
  if (acts[1]) rows.push({ label: "DO NEXT", text: acts[1].title, more: acts.length > 2 ? `+${acts.length - 2} more in the app` : undefined });
  const cols: OverlayText["cols"] = [];
  if (acts[0]) cols.push({ label: "DO NEXT", text: acts[0].title, sub: acts[0].how ?? (acts[1] && `Then: ${acts[1].title}`) });
  if (gear[0]) cols.push({ label: "UPGRADE", text: gear[0].title, sub: gear[1] && `Then: ${gear[1].title}` });
  let last: OverlayText["last"];
  const v = s.verdict;
  if (v) {
    const [kind, tone] = KIND[v.verdict];
    const why = v.reasons.find((r) => r.startsWith("+") || r.startsWith("-"))?.replace(/^[+-]\s*/, "");
    const item = `${kind} · ${v.itemName}${v.verdict === "Equip" && v.slot ? ` → ${v.slot}` : ""}`;
    rows.push({ label: "LAST ITEM", tone, text: `${item}${why ? `, ${why}` : ""}` });
    cols.push({ label: "LAST ITEM", text: item, sub: why, tone });
    last = { text: item, tone };
  }
  const level = s.character?.liveLevel ?? s.character?.codeLevel;
  const who = [level && `Lv ${level}`, s.stage?.label].filter(Boolean).join(" · ");
  const next = !s.ranking ? "Load your guide and character in the app" : (acts[0]?.title ?? gear[0]?.title ?? "Stage done: on track");
  const st = s.settings;
  const keys = [st.cardHotkey && `${key(st.cardHotkey)} card`, st.gearHotkey && `${key(st.gearHotkey)} gear check`, st.hotkey && `${key(st.hotkey)} hide`]
    .filter(Boolean)
    .join(" · ");
  return { gaps: n ? plural(n, "gap") : "", next, rows, keys, who, cols, last };
}
