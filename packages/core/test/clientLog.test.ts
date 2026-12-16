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
  it("parses passive allocations (Lukas's 1.0 log)", () => {
    expect(parseLogLine("2025/12/22 14:53:36 183383031 f4ab5a9a [INFO Client 26700] Successfully allocated passive skill id: auras1, name: Aura Effect")).toEqual({
      type: "passive",
      ts: "2025/12/22 14:53:36",
      id: "auras1",
      name: "Aura Effect",
      allocated: true,
    });
  });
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
  it("1.0 rewards: 'You have received' without a name, a book counted once, no Atlas points", () => {
    const L = (m: string) => `2026/12/15 20:00:00 1 abc [INFO Client 1] : ${m}`;
    const s = summarizeLog(parseLogChunk([
      L("Icy (Ranger) is now level 2"),
      L("You have received +30 to [Spirit|Spirit]."),
      L("You have received 2 Passive Skill Points."),
      L("You have received 2 Weapon Set Passive Skill Points."),
      L("You have received 2 Atlas Skill Points."),
    ].join("\n")));
    expect(s.bonuses.Icy).toEqual(["+30 to Spirit", "2 Weapon Set Passive Skill Points"]);
  });
  it("ignores unknown lines", () => {
    expect(parseLogLine("2026/12/12 19:41:00 6001 abc [INFO Client 100] : Trade accepted.")).toBeNull();
    expect(parseLogLine("")).toBeNull();
  });
});

describe("real 1.0 Client.txt lines (Lukas's PC, 14 Dec 2026, character renamed)", () => {
  const lines = `2026/12/14 12:21:52 6022203 2caa05ff [DEBUG Client 35772] Generating level 1 area "G1_1" with seed 2092140981
2026/12/14 12:21:52 6022468 775ae813 [INFO Client 35772] [SCENE] Set Source [The Riverbank]
2025/12/22 14:53:31 183378250 3ef232c2 [INFO Client 26700] : Test_Char (Druid) is now level 8
2025/12/22 14:53:36 183383031 f4ab5a9a [INFO Client 26700] Successfully allocated passive skill id: auras1, name: Aura Effect
2025/12/22 15:09:58 184365578 2caa22d9 [DEBUG Client 26700] Generating level 65 area "HideoutDreadnought" with seed 1
2025/12/22 15:16:56 184783062 2caa22d9 [DEBUG Client 26700] Generating level 15 area "G1_town" with seed 1
2025/12/22 15:10:58 184425046 3ef232c2 [INFO Client 26700] : Test_Char has been slain.
2026/12/14 12:21:56 6025906 3ef23181 [INFO Client 35772] $SomeoneElse: WTS 4th trial 2 div`;
  it("reads zones, level-ups, passives, town/hideout and deaths, and ignores chat", () => {
    const ev = parseLogChunk(lines).filter((e) => e.type !== "passive");
    expect(parseLogChunk(lines).map((e) => e.type)).toEqual(["zone", "scene", "level-up", "passive", "zone", "zone", "death"]);
    expect(ev[0]).toMatchObject({ zoneId: "G1_1", areaLevel: 1, isTown: false });
    expect(ev[2]).toMatchObject({ charName: "Test_Char", charClass: "Druid", level: 8 });
    expect(ev[3]).toMatchObject({ isHideout: true });
    expect(ev[4]).toMatchObject({ isTown: true });
    expect(summarizeLog(ev).highestAct).toBe(1);
  });
});
