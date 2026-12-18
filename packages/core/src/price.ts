// What closing a gap costs: crafting it (exact for sure steps, rough odds for random orbs) against buying it.
import type { CraftPlan } from "./craftPlan.js";

export interface CraftCost {
  /** Every gap is closed by a step that can't miss. */
  sure: boolean;
  /** Rough odds that one try at every step closes every gap. Absent when a step's odds are unknown. */
  oneIn?: number;
  /** Price of one try at all the needed steps, when poe.ninja lists them all. */
  ex?: number;
  /** How many random orbs have to hit. */
  lucky: number;
  /** The single best step: its orb, odds, price and the gap it aims for. only: other gaps stay open. */
  best?: { currency: string; count: number; oneIn?: number; ex?: number; text: string; only: boolean };
}

/** Steps that must run before a later one even though they close no gap themselves. */
const LEADS = /^(Omen|Scroll)|Transmutation|Regal|Catalyst$/;

/** Cost and odds of the plan's steps up to the last one that closes a gap. undefined: crafting can't close one. */
export function craftCost(plan: CraftPlan, prices: Record<string, number>): CraftCost | undefined {
  if (plan.blocked || !plan.aims.length) return undefined;
  const aimed = plan.aims.filter((a) => a.step !== undefined).map((a) => ({ ...a, i: a.step! - 1 }));
  if (!aimed.length) return undefined;
  const ids = [...new Set(aimed.map((a) => a.i))].sort((a, b) => a - b);
  const last = ids[ids.length - 1];
  const exOf = (i: number) => {
    const p = prices[plan.steps[i].currency];
    return p === undefined ? undefined : p * plan.steps[i].count;
  };
  const sum = (is: number[]) => is.map(exOf).reduce((a, b) => (a === undefined || b === undefined ? undefined : a + b), 0 as number | undefined);
  const all = aimed.length === plan.aims.length;
  const steps = ids.map((i) => plan.steps[i]);
  const sure = all && steps.every((s) => s.risk === "safe");
  const known = steps.every((s) => s.risk === "safe" || s.oneIn !== undefined);
  const top = [...aimed].sort((a, b) => oddsOf(plan, a.i) - oddsOf(plan, b.i))[0];
  return {
    sure,
    oneIn: all && known && !sure ? steps.reduce((n, s) => n * (s.oneIn ?? 1), 1) : undefined,
    ex: all ? sum(plan.steps.flatMap((s, i) => (ids.includes(i) || (i < last && LEADS.test(s.currency)) ? [i] : []))) : undefined,
    lucky: steps.filter((s) => s.risk !== "safe").length,
    best: { currency: plan.steps[top.i].currency, count: plan.steps[top.i].count, oneIn: plan.steps[top.i].risk === "safe" ? undefined : plan.steps[top.i].oneIn, ex: exOf(top.i), text: top.text, only: plan.aims.length > 1 },
  };
}
const oddsOf = (plan: CraftPlan, i: number) => (plan.steps[i].risk === "safe" ? 0 : (plan.steps[i].oneIn ?? Infinity));

/** "1 in 27", "1 in 3,000": two figures are all the rough odds are worth above 1,000. */
export function oddsText(oneIn: number): string {
  const n = Math.max(1, Math.round(oneIn));
  const digits = 10 ** Math.max(0, String(n).length - 2);
  return `1 in ${(n < 1000 ? n : Math.round(n / digits) * digits).toLocaleString("en-US")}`;
}

/**
 * Buy or craft, in one line. buyEx: the live price of a unique, or the cheapest the user saw on trade.
 * Random crafting pays when the price is above what the tries cost on average (odds x price of one try).
 */
export function buyOrCraft(craft: CraftCost | undefined, buyEx: number | undefined, money: (ex: number) => string, what = "this one"): { pick: "buy" | "craft" | "look"; head: string; text: string } {
  if (craft?.sure) {
    if (buyEx !== undefined && craft.ex !== undefined && buyEx < craft.ex) return { pick: "buy", head: `Buy it for ${money(buyEx)}.`, text: "Crafting it costs more." };
    return { pick: "craft", head: craft.ex !== undefined ? `Craft it for ${money(craft.ex)}.` : "Craft it.", text: "No luck needed, it works every time." };
  }
  if (buyEx === undefined) return { pick: "look", head: "Look up the price first.", text: craft?.oneIn ? "Then you see if orbs are worth a try." : "Orbs can't be relied on here." };
  if (craft?.oneIn !== undefined && craft.ex !== undefined && craft.oneIn * craft.ex < buyEx)
    return { pick: "craft", head: `Try the orb${craft.lucky > 1 ? "s" : ""} first.`, text: `${money(craft.ex)} a try, and buying costs ${money(buyEx)}.` };
  return { pick: "buy", head: `Buy it for ${money(buyEx)}.`, text: craft?.lucky ? `Don't spend orbs on ${what}.` : "Orbs can't make this one." };
}
