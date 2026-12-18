import { itemContributions } from "./mods.js";
import type { Build, Item, StatTotals } from "./types.js";

const POOLS = ["life", "energyShield", "mana"] as const;
const RES = ["fireRes", "coldRes", "lightningRes", "chaosRes"] as const;

/**
 * The character with items the user confirmed as equipped (gear check) swapped in.
 * Stat totals move by the flat difference between the old and new item.
 * shortcut: ignores "% increased maximum Life/ES" scaling and attribute bonuses; a PoB refresh corrects it.
 */
export function applyEquipped(build: Build, equipped: Record<string, Item>): Build {
  const slots = Object.keys(equipped);
  if (!slots.length) return build;
  const stats: StatTotals = { ...build.stats };
  for (const slot of slots) {
    const before = itemContributions(build.items[slot]);
    const after = itemContributions(equipped[slot]);
    const delta = (k: keyof typeof after) => (after[k] ?? 0) - (before[k] ?? 0);
    for (const k of POOLS) if (stats[k] !== undefined) stats[k] = Math.max(0, stats[k]! + delta(k));
    for (const k of ["spirit", "spiritFree"] as const) if (stats[k] !== undefined) stats[k] = stats[k]! + delta("spirit");
    for (const k of RES) {
      const have = stats[k];
      if (have === undefined) continue;
      const overKey = `${k}OverCap` as "fireResOverCap";
      const over = k === "chaosRes" ? 0 : (stats[overKey] ?? 0);
      const max = Math.max(75, over > 0 ? have : 75); // the character's max res, when PoB shows it at a higher cap
      const uncapped = have + over + delta(k);
      stats[k] = Math.min(uncapped, max);
      if (k !== "chaosRes" && stats[overKey] !== undefined) stats[overKey] = Math.max(0, uncapped - max);
    }
  }
  return { ...build, items: { ...build.items, ...equipped }, stats };
}
