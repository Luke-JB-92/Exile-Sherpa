/**
 * Parser for lines of Path of Exile 2's Client.txt.
 *
 * Line shape: "2026/12/12 20:20:45 123456789 abcdef12 [INFO Client 1234] <message>"
 * Formats confirmed against open-source PoE2 tools (Exiled Exchange 2, Path of Levelling 2).
 */

export type LogEvent =
  | { type: "level-up"; ts?: string; charName: string; charClass: string; level: number }
  | { type: "zone"; ts?: string; zoneId: string; areaLevel: number; isTown: boolean; isHideout: boolean }
  | { type: "scene"; ts?: string; name: string }
  | { type: "permanent-bonus"; ts?: string; charName: string; bonus: string }
  | { type: "skill-points"; ts?: string; points: number; pointType: string }
  | { type: "death"; ts?: string; charName: string }
  | { type: "passive"; ts?: string; id: string; name: string; allocated: boolean };

const PREFIX = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})\s+\d+\s+\S+\s+\[[^\]]+\]\s?(.*)$/;
const LEVEL_UP = /^: (.+) \((.+)\) is now level (\d+)$/;
const ZONE_GEN = /^Generating level (\d+) area "([^"]+)"(?: with seed \d+)?/;
const SCENE = /^\[SCENE\] Set Source \[(.+)\]$/;
const BONUS = /^: (.+) has received (.+?)\.?$/;
// 1.0 also writes rewards without the name: "You have received +30 to [Spirit|Spirit]."
const YOU_BONUS = /^: You have received (.+?)\.?$/;
/** "[Resistances|Cold Resistance]" -> "Cold Resistance", "[Charm]" -> "Charm". */
const plain = (s: string) => s.replace(/\[(?:[^\]|]*\|)?([^\]]+)\]/g, "$1");
const POINTS = /^: You have received (\d+|an?) (.*?) ?Skill Points?\.$/;
const SLAIN = /^: (.+) has been slain\.$/;
// "Successfully allocated passive skill id: auras1, name: Aura Effect" (1.0). The refund wording is a guess.
const PASSIVE = /^Successfully (allocated|unallocated|deallocated|refunded) passive skill id: ([^,]+), name: (.+)$/;

export function isTownZone(zoneId: string): boolean {
  return /town/i.test(zoneId);
}
export function isHideoutZone(zoneId: string): boolean {
  return /hideout/i.test(zoneId);
}

export function parseLogLine(line: string): LogEvent | null {
  const m = PREFIX.exec(line.trimEnd());
  if (!m) return null;
  const [, ts, msg] = m;
  let r: RegExpExecArray | null;
  if ((r = LEVEL_UP.exec(msg))) return { type: "level-up", ts, charName: r[1], charClass: r[2], level: parseInt(r[3], 10) };
  if ((r = ZONE_GEN.exec(msg)))
    return { type: "zone", ts, zoneId: r[2], areaLevel: parseInt(r[1], 10), isTown: isTownZone(r[2]), isHideout: isHideoutZone(r[2]) };
  if ((r = SCENE.exec(msg))) return { type: "scene", ts, name: r[1] };
  if ((r = POINTS.exec(msg)))
    return { type: "skill-points", ts, points: r[1].startsWith("a") ? 1 : parseInt(r[1], 10), pointType: r[2].trim() || "Passive" };
  if ((r = SLAIN.exec(msg))) return { type: "death", ts, charName: r[1] };
  if ((r = PASSIVE.exec(msg))) return { type: "passive", ts, id: r[2].trim(), name: r[3].trim(), allocated: r[1] === "allocated" };
  if ((r = BONUS.exec(msg))) return { type: "permanent-bonus", ts, charName: r[1], bonus: plain(r[2]) };
  if ((r = YOU_BONUS.exec(msg))) return { type: "permanent-bonus", ts, charName: "", bonus: plain(r[1]) };
  return null;
}

/** Splits a chunk of log text into events, ignoring unknown lines. */
export function parseLogChunk(text: string): LogEvent[] {
  const out: LogEvent[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const e = parseLogLine(line);
    if (e) out.push(e);
  }
  return out;
}

export interface LogSummary {
  /** Latest level-up seen per character name. */
  levels: Record<string, number>;
  /** Most recently active character (from level-ups and bonuses). */
  activeChar?: string;
  lastZone?: { zoneId: string; areaLevel: number; isTown: boolean; isHideout: boolean };
  /** Permanent bonuses received, per character. */
  bonuses: Record<string, string[]>;
  /** Characters whose history in this log starts at level 2 or below (full campaign visible). */
  fullHistory: Record<string, boolean>;
  /** Highest campaign act seen in zone ids (G1_ -> 1 ...), per active char session. */
  highestAct: number;
}

export function summarizeLog(events: LogEvent[], prev?: LogSummary): LogSummary {
  const s: LogSummary = prev
    ? { ...prev, levels: { ...prev.levels }, bonuses: { ...prev.bonuses }, fullHistory: { ...prev.fullHistory } }
    : { levels: {}, bonuses: {}, fullHistory: {}, highestAct: 0 };
  for (const e of events) {
    if (e.type === "level-up") {
      if (!(e.charName in s.levels)) s.fullHistory[e.charName] = e.level <= 2;
      if (s.activeChar !== e.charName) s.highestAct = 0;
      s.levels[e.charName] = e.level;
      s.activeChar = e.charName;
    } else if (e.type === "zone") {
      s.lastZone = { zoneId: e.zoneId, areaLevel: e.areaLevel, isTown: e.isTown, isHideout: e.isHideout };
      const act = /^G(\d+)_/.exec(e.zoneId) ?? /^P(\d+)_/.exec(e.zoneId);
      if (act) {
        const n = e.zoneId.startsWith("P") ? 4 + parseInt(act[1], 10) * 0.1 : parseInt(act[1], 10);
        s.highestAct = Math.max(s.highestAct, n);
      }
    } else if (e.type === "permanent-bonus") {
      const who = e.charName || s.activeChar; // "You have received" has no name: the active character
      if (!who) continue;
      s.bonuses[who] = [...(s.bonuses[who] ?? []), e.bonus];
      s.activeChar = who;
    } else if (e.type === "skill-points" && s.activeChar && /weapon set/i.test(e.pointType)) {
      // A campaign book logs "2 Passive Skill Points" and "2 Weapon Set Passive Skill Points": count the quest once.
      // Atlas points are endgame, not campaign.
      s.bonuses[s.activeChar] = [...(s.bonuses[s.activeChar] ?? []), `${e.points} ${e.pointType} Skill Points`];
    }
  }
  return s;
}
