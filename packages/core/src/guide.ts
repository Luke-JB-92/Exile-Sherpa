import type { Build, Guide, GuideStage } from "./types.js";

/**
 * Picks the guide stage for a character level: the first stage (sorted by level)
 * whose level is at or above the character's level, i.e. the stage you are
 * working towards. Past the last stage, the last stage. A manual override by
 * stage id wins when it exists.
 */
export function pickStage(guide: Guide, level: number, overrideId?: string | null): GuideStage | undefined {
  if (!guide.stages.length) return undefined;
  if (overrideId) {
    const o = guide.stages.find((s) => s.id === overrideId);
    if (o) return o;
  }
  const sorted = [...guide.stages].sort((a, b) => a.level - b.level);
  return sorted.find((s) => s.level >= level) ?? sorted[sorted.length - 1];
}

export function nextStage(guide: Guide, stage: GuideStage): GuideStage | undefined {
  const sorted = [...guide.stages].sort((a, b) => a.level - b.level);
  const i = sorted.findIndex((s) => s.id === stage.id);
  return i >= 0 ? sorted[i + 1] : undefined;
}

export function describeBuild(b: Build): string {
  return `Level ${b.level} ${b.ascendancy ?? b.className}${b.mainSkill ? ` (${b.mainSkill})` : ""}`;
}

let counter = 0;
export function newStageId(): string {
  counter++;
  return `s${Date.now().toString(36)}${counter}`;
}
