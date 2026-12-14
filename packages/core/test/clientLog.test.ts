import { describe, it, expect } from "vitest";
import { parseLogChunk, parseLogLine, summarizeLog } from "../src/index.js";

const LOG = `2026/12/12 19:00:01 1000 abc [INFO Client 100] : Sparky (Ranger) is now level 2
2026/12/12 19:05:00 2000 abc [DEBUG Client 100] Generating level 4 area "G1_4" with seed 3044246516
2026/12/12 19:06:00 2001 abc [INFO Client 100] [SCENE] Set Source [The Grelwood]
2026/12/12 19:10:00 3000 abc [INFO Client 100] : Sparky has received +10% to [Resistances|Cold Resistance]
2026/12/12 19:11:00 3001 abc [INFO Client 100] : You have received 2 Weapon Set Skill Points.
2026/12/12 19:20:00 4000 abc [DEBUG Client 100] Generating level 15 area "G1_town" with seed 1
2026/12/12 19:30:00 5000 abc [DEBUG Client 100] Generating level 22 area "G2_1" with seed 7
2026/12/12 19:31:00 5001 abc [INFO Client 100] : Sparky (Ranger) is now level 23
2026/12/12 19:40:00 6000 abc [DEBUG Client 100] Generating level 65 area "HideoutFelled" with seed 1
some garbage line
2026/12/12 19:41:00 6001 abc [INFO Client 100] : Sparky has been slain.`;

describe("Client.txt parser", () => {
  it("parses level-ups, zones, bonuses and points", () => {
    const ev = parseLogChunk(LOG);
    expect(ev.map((e) => e.type)).toEqual(["level-up", "zone", "scene", "permanent-bonus", "skill-points", "zone", "zone", "level-up", "zone", "death"]);
    expect(ev[0]).toMatchObject({ charName: "Sparky", charClass: "Ranger", level: 2 });
    expect(ev[5]).toMatchObject({ zoneId: "G1_town", isTown: true });
    expect(ev[8]).toMatchObject({ isHideout: true, areaLevel: 65 });
  });
  it("summarises the active character, level, last zone and campaign bonuses", () => {
    const s = summarizeLog(parseLogChunk(LOG));
    expect(s.activeChar).toBe("Sparky");
    expect(s.levels.Sparky).toBe(23);
    expect(s.fullHistory.Sparky).toBe(true);
    expect(s.lastZone?.isHideout).toBe(true);
    expect(s.bonuses.Sparky).toHaveLength(2);
    expect(s.highestAct).toBe(2);
  });
  it("ignores unknown lines", () => {
    expect(parseLogLine("2026/12/12 19:41:00 6001 abc [INFO Client 100] : Trade accepted.")).toBeNull();
    expect(parseLogLine("")).toBeNull();
  });
});
