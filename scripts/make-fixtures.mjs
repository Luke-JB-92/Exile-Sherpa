// Generates synthetic Path of Building (PoE2) XML fixtures and their PoB codes.
// Usage: node scripts/make-fixtures.mjs
// The builds are invented for tests and the in-app demo; they are not real guides.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "packages/core/package.json"));
const { zlibSync, strToU8 } = require("fflate");

const tree = JSON.parse(readFileSync(join(root, "packages/data/generated/tree.json"), "utf8"));
const asc = new Set(Object.values(tree.ascendancies).flatMap((a) => [...a.nodes, a.start]));
const pool = Object.keys(tree.notables).map(Number).filter((n) => !asc.has(n)).sort((a, b) => a - b);
const deadeye = tree.ascendancies.Deadeye.nodes;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function xml({ level, ascNodes, treeNodes, stats, skills, items, mainSocketGroup = 1 }) {
  const nodes = [...treeNodes, ...ascNodes].join(",");
  const statXml = Object.entries(stats).map(([k, v]) => `\t\t<PlayerStat stat="${k}" value="${v}"/>`).join("\n");
  const skillXml = skills
    .map(
      (s) =>
        `\t\t\t<Skill enabled="true" slot="${s.slot ?? ""}" label="${s.label ?? ""}" mainActiveSkill="1">\n` +
        s.gems
          .map(
            (g) =>
              `\t\t\t\t<Gem nameSpec="${g.name}" skillId="${g.support ? "Support" : ""}${g.name.replace(/\W/g, "")}" gemId="Metadata/Items/Gems/${g.support ? "SupportGem" : "SkillGem"}${g.name.replace(/\W/g, "")}" level="${g.level}" quality="0" enabled="true"/>`,
          )
          .join("\n") +
        `\n\t\t\t</Skill>`,
    )
    .join("\n");
  const itemXml = items.map((it, i) => `\t\t<Item id="${i + 1}">\n${esc(it.raw)}\n\t\t</Item>`).join("\n");
  const slotXml = items.map((it, i) => `\t\t\t<Slot name="${it.slot}" itemId="${i + 1}"/>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
	<Build level="${level}" targetVersion="0_1" className="Ranger" ascendClassName="Deadeye" mainSocketGroup="${mainSocketGroup}" characterLevelAutoMode="false">
${statXml}
	</Build>
	<Tree activeSpec="1">
		<Spec title="Main" treeVersion="1_0" classId="2" ascendClassId="1" nodes="${nodes}" masteryEffects=""/>
	</Tree>
	<Skills activeSkillSet="1" defaultGemLevel="normalMaximum">
		<SkillSet id="1">
${skillXml}
		</SkillSet>
	</Skills>
	<Items activeItemSet="1">
${itemXml}
		<ItemSet id="1" useSecondWeaponSet="false">
${slotXml}
		</ItemSet>
	</Items>
	<Config/>
</PathOfBuilding2>
`;
}

const rare = (name, base, ilvl, implicits, mods) =>
  ["Rarity: RARE", name, base, `Item Level: ${ilvl}`, `Implicits: ${implicits.length}`, ...implicits, ...mods].join("\n");
const unique = (name, base, mods) => ["Rarity: UNIQUE", name, base, "Item Level: 80", "Implicits: 0", ...mods].join("\n");

const mainSkills = (lvl, supports) => [
  { label: "Main", gems: [{ name: "Lightning Arrow", level: lvl }, ...supports.map((s) => ({ name: s, level: 1, support: true }))] },
  { label: "Aura", gems: [{ name: "Herald of Thunder", level: Math.max(1, lvl - 4) }] },
];

function guideItems(stage) {
  const k = stage; // 1, 2 or 3
  return [
    { slot: "Weapon 1", raw: rare("Storm Song", "Dualstring Bow", 60 + k * 5, [], [`${60 + k * 30}% increased Physical Damage`, `Adds 5 to ${60 + k * 20} Lightning Damage`, `+${k} to Level of all Projectile Skills`]) },
    { slot: "Helmet", raw: rare("Grim Visor", "Leatherbound Hood", 70, [], [`+${40 + k * 20} to maximum Life`, `+${20 + k * 5}% to Fire Resistance`, "+100 to Evasion Rating"]) },
    { slot: "Body Armour", raw: rare("Dusk Wrap", "Quilted Vest", 75, [], [`+${60 + k * 25} to maximum Life`, `+${25 + k * 3}% to Lightning Resistance`, "+150 to Evasion Rating"]) },
    { slot: "Gloves", raw: rare("Storm Grip", "Suede Bracers", 70, [], [`+${30 + k * 15} to maximum Life`, `${6 + k}% increased Attack Speed`, `+${20 + k * 4}% to Cold Resistance`]) },
    { slot: "Boots", raw: rare("Gale Stride", "Laced Boots", 70, [], [`${k === 1 ? 20 : 30}% increased Movement Speed`, `+${40 + k * 15} to maximum Life`, `+${20 + k * 5}% to Lightning Resistance`]) },
    { slot: "Amulet", raw: rare("Spirit Charm", "Jade Amulet", 72, ["+20 to Dexterity"], [`+${30 + k * 10} to maximum Life`, `+${k} to Level of all Projectile Skills`, `+${20 + k * 3}% to Fire Resistance`]) },
    { slot: "Ring 1", raw: rare("Dire Loop", "Sapphire Ring", 75, ["+25% to Cold Resistance"], [`+${40 + k * 10} to maximum Life`, `+${25 + k * 3}% to Lightning Resistance`]) },
    { slot: "Ring 2", raw: rare("Rune Coil", "Ruby Ring", 75, ["+25% to Fire Resistance"], [`+${50 + k * 10} to maximum Life`, `+${28 + k * 3}% to Cold Resistance`]) },
    { slot: "Belt", raw: k >= 2 ? unique("Headhunter", "Heavy Belt", ["+60 to Strength", "+60 to Dexterity", "+60 to maximum Life"]) : rare("Girdle Wrap", "Wide Belt", 70, [], ["+60 to maximum Life", "+30% to Cold Resistance"]) },
  ];
}

const stages = [
  { file: "guide-stage-1", label: "Act 1-3 leveling", level: 30, asc: 2, nodes: 31, stats: { Life: 700, EnergyShield: 0, FireResist: 30, ColdResist: 30, LightningResist: 40, ChaosResist: 0, Spirit: 30 }, gemLvl: 10, sup: ["Chain"] },
  { file: "guide-stage-2", label: "Campaign end / early maps", level: 65, asc: 4, nodes: 64, stats: { Life: 1700, EnergyShield: 0, FireResist: 75, ColdResist: 75, LightningResist: 75, ChaosResist: 0, Spirit: 100 }, gemLvl: 16, sup: ["Chain", "Lightning Penetration"] },
  { file: "guide-stage-3", label: "Endgame", level: 90, asc: 8, nodes: 90, stats: { Life: 3200, EnergyShield: 0, FireResist: 76, ColdResist: 76, LightningResist: 76, ChaosResist: 10, Spirit: 150 }, gemLvl: 20, sup: ["Chain", "Lightning Penetration", "Martial Tempo"] },
];

const outDir = join(root, "packages/core/test/fixtures/pob");
mkdirSync(outDir, { recursive: true });
const encode = (x) => Buffer.from(zlibSync(strToU8(x), { level: 9 })).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");

stages.forEach((s, i) => {
  const x = xml({
    level: s.level,
    ascNodes: deadeye.slice(0, s.asc),
    treeNodes: pool.slice(0, s.nodes),
    stats: s.stats,
    skills: mainSkills(s.gemLvl, s.sup),
    items: guideItems(i + 1),
  });
  writeFileSync(join(outDir, `${s.file}.xml`), x);
  writeFileSync(join(outDir, `${s.file}.txt`), encode(x));
});

// Character: level 58, 2 ascendancy points, cold res under cap, life short, weaker ring and boots.
const charItems = [
  { slot: "Weapon 1", raw: rare("Grim Song", "Dualstring Bow", 58, [], ["70% increased Physical Damage", "Adds 4 to 50 Lightning Damage", "+1 to Level of all Projectile Skills"]) },
  { slot: "Helmet", raw: rare("Bone Hood", "Leatherbound Hood", 60, [], ["+70 to maximum Life", "+32% to Fire Resistance"]) },
  { slot: "Body Armour", raw: rare("Rot Wrap", "Quilted Vest", 61, [], ["+90 to maximum Life", "+30% to Lightning Resistance", "+120 to Evasion Rating"]) },
  { slot: "Gloves", raw: rare("Dread Grip", "Suede Bracers", 55, [], ["+50 to maximum Life", "7% increased Attack Speed", "+22% to Cold Resistance"]) },
  { slot: "Boots", raw: rare("Mire Track", "Laced Boots", 54, [], ["10% increased Movement Speed", "+60 to maximum Life", "+28% to Lightning Resistance"]) },
  { slot: "Amulet", raw: rare("Bane Charm", "Jade Amulet", 60, ["+20 to Dexterity"], ["+45 to maximum Life", "+1 to Level of all Projectile Skills", "+25% to Fire Resistance"]) },
  { slot: "Ring 1", raw: rare("Doom Loop", "Sapphire Ring", 58, ["+25% to Cold Resistance"], ["+50 to maximum Life", "+26% to Lightning Resistance"]) },
  { slot: "Ring 2", raw: rare("Ghoul Band", "Ruby Ring", 50, ["+25% to Fire Resistance"], ["+12 to Dexterity", "+8% to Chaos Resistance"]) },
  { slot: "Belt", raw: rare("Vise Cord", "Wide Belt", 52, [], ["+40 to maximum Life", "+16% to Cold Resistance"]) },
];
const charXml = xml({
  level: 58,
  ascNodes: deadeye.slice(0, 2),
  treeNodes: [...pool.slice(0, 52), ...pool.slice(200, 203)],
  stats: { Life: 1250, EnergyShield: 0, FireResist: 75, FireResistOverCap: 32, ColdResist: 61, LightningResist: 75, ChaosResist: -12, Spirit: 100 },
  skills: mainSkills(13, ["Chain"]),
  items: charItems,
});
writeFileSync(join(outDir, "character.xml"), charXml);
writeFileSync(join(outDir, "character.txt"), encode(charXml));
console.log("fixtures written to", outDir);

// Demo passive path for the Tree tab (SHERPA_DEMO_TREE=1): a Maxroll-style .build stage whose allocation order walks the
// real tree from the Ranger start to nearby notables, and a level 24 character who has taken its first 20 nodes.
const map = JSON.parse(readFileSync(join(root, "packages/data/generated/tree-map.json"), "utf8"));
const links = new Map();
for (const [a, b] of map.edges) for (const [x, y] of [[a, b], [b, a]]) links.set(x, [...(links.get(x) ?? []), y]);
/** Shortest route (node ids, start excluded) from any node in `from` to the nearest node passing `goal`. */
function route(from, goal) {
  const prev = new Map([...from].map((n) => [n, -1]));
  const queue = [...from];
  while (queue.length) {
    const n = queue.shift();
    if (!from.has(n) && goal(n)) {
      const out = [];
      for (let x = n; !from.has(x); x = prev.get(x)) out.unshift(x);
      return out;
    }
    for (const m of links.get(n) ?? []) if (!prev.has(m) && map.nodes[m]?.[2] !== 4) (prev.set(m, n), queue.push(m));
  }
  return [];
}
const RANGER = 50459;
const taken = new Set([RANGER]);
const path = [];
while (path.length < 45) {
  const r = route(taken, (n) => map.nodes[n][2] === 1); // walk to the nearest notable not taken yet
  if (!r.length) break;
  r.forEach((n) => (taken.add(n), path.push(n)));
}
const stringId = Object.fromEntries(Object.entries(tree.ids).map(([s, n]) => [n, s]));
const demoDir = join(root, "apps/desktop/demo");
writeFileSync(
  join(demoDir, "tree-stage.build.txt"),
  JSON.stringify({
    name: "Demo passive path (synthetic)",
    ascendancy: "Ranger1",
    passives: path.filter((n) => stringId[n]).map((n, i) => ({ id: stringId[n], level_interval: [1, 100], additional_text: `Allocation Step #${i + 1}` })),
    skills: [],
    inventory_slots: [],
  }),
);
const treeCharXml = xml({
  level: 24,
  ascNodes: deadeye.slice(0, 2),
  treeNodes: path.slice(0, 20),
  stats: { Life: 520, EnergyShield: 0, FireResist: 40, ColdResist: 35, LightningResist: 45, ChaosResist: 0, Spirit: 30 },
  skills: mainSkills(9, ["Chain"]),
  items: charItems,
});
writeFileSync(join(demoDir, "tree-character.txt"), encode(treeCharXml));
