import type { ViewState } from "../shared/types";

export interface OverlayText {
  /** Red chip, e.g. "2 gaps" (doll slots off target); empty when none. */
  gaps: string;
  /** The pill's one line: the best next step, no "Next:" prefix. */
  next: string;
  rows: { label: string; text: string; more?: string; tone?: string }[];
}

const KIND: Record<string, [string, string]> = { Equip: ["EQUIP", "green"], Sell: ["SELL", "yellow"], "Craft base": ["CRAFT", "blue"], Salvage: ["SALVAGE", "salvage"] };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** What the in-game overlay shows, derived from the app state only. */
export function overlayText(s: ViewState): OverlayText {
  const acts = s.ranking?.activities ?? [];
  const gear = s.ranking?.gear ?? [];
  const n = (s.doll ?? []).filter((d) => d.state !== "ok").length; // gear slots that need work, as on the doll
  const rows: OverlayText["rows"] = [];
  if (gear[0]) rows.push({ label: "UPGRADE", text: gear[0].title, more: gear.length > 1 ? `+${plural(gear.length - 1, "more upgrade")} in the app` : undefined });
  if (acts[1]) rows.push({ label: "DO NEXT", text: acts[1].title, more: acts.length > 2 ? `+${acts.length - 2} more in the app` : undefined });
  const v = s.verdict;
  if (v) {
    const [kind, tone] = KIND[v.verdict];
    const why = v.reasons.find((r) => r.startsWith("+") || r.startsWith("-"))?.replace(/^[+-]\s*/, "");
    rows.push({ label: "LAST ITEM", tone, text: `${kind} · ${v.itemName}${v.verdict === "Equip" && v.slot ? ` → ${v.slot}` : ""}${why ? `, ${why}` : ""}` });
  }
  const next = !s.ranking ? "Load your guide and character in the app" : (acts[0]?.title ?? gear[0]?.title ?? "Stage done: on track");
  return { gaps: n ? plural(n, "gap") : "", next, rows };
}
