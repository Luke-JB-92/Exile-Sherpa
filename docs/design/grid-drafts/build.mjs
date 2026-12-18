// Builds the three drafts as plain HTML next to this file: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { tree, guide, filter, settings } from "./tabs.mjs";

const read = (n) => readFileSync(new URL(`./${n}`, import.meta.url), "utf8");
const PANEL = { // x, y, w, h on the 1263 x 967 equipment panel (same numbers as renderer/panel.ts)
  "Weapon 1": [100, 42, 225, 436], Helmet: [515, 18, 222, 222], "Weapon 2": [928, 42, 222, 436], Amulet: [773, 228, 119, 117],
  "Ring 1": [360, 357, 118, 120], "Body Armour": [515, 253, 222, 327], "Ring 2": [773, 357, 119, 120], Gloves: [255, 490, 223, 223],
  Belt: [515, 597, 222, 116], Boots: [773, 490, 222, 223], "Flask 1": [312, 727, 112, 213], "Charm 1": [463, 778, 108, 110],
  "Charm 2": [571, 778, 109, 110], "Charm 3": [680, 778, 108, 110], "Flask 2": [830, 727, 113, 213],
};
// Own silhouettes; the app puts the real item icon here.
const ICON = {
  bow: ["0 0 60 150", `<path d="M18 4c30 20 38 48 34 71 4 23-4 51-34 71 14-22 20-44 21-60l-5-11 5-11C38 48 32 26 18 4Z"/><path class="s" d="M18 6 14 75l4 69M4 75h44M4 75l8-5M4 75l8 5"/><path class="l" d="M37 64l10 2M37 86l10-2"/>`],
  quiver: ["0 0 60 150", `<path d="M20 44 15 12l8 6 5 24ZM31 42 30 6l8 8-1 27ZM40 41l7-29 6 9-6 20Z"/><path d="M15 42l32-5 4 88c-6 14-22 16-27 5L15 42Z"/><path class="l" d="M16 56l32-5M22 112l28-4M28 42l8 92"/>`],
  helm: ["0 0 100 100", `<path d="M50 8c25 2 36 20 35 45l-5 33-18 8 2-30-14-8-14 8 2 30-18-8-5-33C14 28 25 10 50 8Z"/><path class="l" d="M50 8v48M18 46c18-7 46-7 64 0M28 22c12-8 32-8 44 0"/><path class="h" d="M27 54l17 4-2 8-14-4ZM73 54l-17 4 2 8 14-4Z"/>`],
  body: ["0 0 100 150", `<path d="M34 8c6 9 26 9 32 0l24 12 6 34-15 5-3 34 7 46c-22 10-48 10-70 0l7-46-3-34-15-5 6-34L34 8Z"/><path class="l" d="M50 18v122M20 60c18 10 42 10 60 0M24 92c16 7 36 7 52 0M10 24l12 34M90 24 78 58M34 10l16 34 16-34M22 118c18 7 38 7 56 0"/>`],
  gloves: ["0 0 100 100", `<path d="M12 40c0-8 8-8 8 0V18c0-7 8-7 8 0v-6c0-7 8-7 8 0v7c0-6 8-6 8 0v37l-5 32H15L12 40Z"/><path d="M88 46c0-8-8-8-8 0V26c0-7-8-7-8 0v-6c0-7-8-7-8 0v7c0-6-8-6-8 0v34l5 33h24l3-48Z"/><path class="l" d="M14 70h27M15 79h25M60 76h26M61 85h25M28 18v28M36 19v27M72 26v28M64 27v27"/>`],
  boots: ["0 0 100 100", `<path d="M10 10h28l2 46c8 8 12 14 12 24H8l4-30L10 10Z"/><path d="M56 18h27l2 42c7 7 11 14 11 26H53l4-28-1-40Z"/><path class="l" d="M10 22h28M11 34h28M12 50h27M8 74h44M56 30h28M57 42h27M57 60h28M53 80h43"/>`],
  belt: ["0 0 150 80", `<path d="M6 26c44 14 94 14 138 0l-4 30c-40 13-90 13-130 0L6 26Z"/><path class="h" d="M58 24h34v38H58z"/><path class="l" d="M58 24h34v38H58zM66 32h18v22H66zM12 34c14 5 30 8 44 9M94 43c14-1 30-4 44-9M24 40v16M40 43v16M110 43v16M126 40v16"/>`],
  ring: ["0 0 100 100", `<path fill-rule="evenodd" d="M50 34a30 30 0 1 0 .1 0ZM50 43a21 21 0 1 1-.1 0Z"/><path d="M32 26 42 10h16l10 16-18 18Z"/><path class="l" d="M32 26h36M42 10l8 34 8-34"/>`],
  amulet: ["0 0 100 100", `<path class="s" d="M50 56C22 44 16 24 22 8M50 56c28-12 34-32 28-48"/><path d="M50 50l20 16-8 24H38l-8-24Z"/><path class="h" d="M50 60l9 8-4 12H45l-4-12Z"/><path class="l" d="M50 50v10M30 66l11 2M70 66l-11 2"/>`],
  flask: ["0 0 60 130", `<path d="M22 6h16v20l8 10c8 12 8 76 0 88H14c-8-12-8-76 0-88l8-10V6Z"/><path class="j" d="M13 58c10 5 24-5 34 0 3 20 2 46-3 60H16c-5-14-6-40-3-60Z"/><path class="l" d="M20 14h20M20 26h20M18 44c-2 16-2 50 0 66"/>`],
  charm: ["0 0 100 100", `<path class="s" d="M50 24V8M40 8h20"/><path d="M50 22c20 10 28 28 22 48L50 92 28 70c-6-20 2-38 22-48Z"/><path class="h" d="M50 40c9 5 12 14 9 22l-9 11-9-11c-3-8 0-17 9-22Z"/><path class="l" d="M50 22v18M50 73v19M28 70l13-8M72 70l-13-8"/>`],
};
const svg = (k, cls = "") => `<svg class="ico ${cls}" viewBox="${ICON[k][0]}" aria-hidden="true">${ICON[k][1]}</svg>`;

// Orb rates are poe.ninja's of 18 Dec 2026: Exalted 1, Regal 0.9, Chaos 12, Greater Exalted 14.1 ex; 1 div = 250.2 ex.
const DICE = `<svg class="pi" viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M3 1h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm1.8 2.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM8 6.600a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm3.200 3a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"/></svg>`;
// "1 in N": N = mod families that can still roll on the item (crafting.json). Real weights are not public, so it is a rough guide.
const SLOTS = [ // id, name, icon, state, what is missing, price, how, icon class
  ["Weapon 1", "Weapon", "bow", "amber", "2 missing", "?", "buy"], ["Helmet", "Helmet", "helm", "amber", "evasion", "0.9 ex", "craft"],
  ["Weapon 2", "Off hand", "quiver", "ok"], ["Ring 1", "Ring 1", "ring", "ok"], ["Body Armour", "Body", "body", "ok"], ["Gloves", "Gloves", "gloves", "ok"],
  ["Amulet", "Amulet", "amulet", "amber", "3 missing", "45 ex", "buy"], ["Ring 2", "Ring 2", "ring", "red", "3 missing", "30 ex", "buy"],
  ["Belt", "Belt", "belt", "amber", "Headhunter", "358 div", "buy"], ["Boots", "Boots", "boots", "amber", "movement speed", "1 in 5", "chance"],
  ["Flask 1", "Life flask", "flask", "ok"], ["Charm 1", "Charm 1", "charm", "ok"], ["Charm 2", "Charm 2", "charm", "ok"], ["Charm 3", "Charm 3", "charm", "ok"],
  ["Flask 2", "Mana flask", "flask", "ok", "", "", "", "mana"],
];
const pct = (v, t) => `${((v / t) * 100).toFixed(3)}%`;
const HAMMER = `<svg class="pi" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5.5 6.5 2l3 2.2-1.3 1.6 6 6.2-2 2-6-6.2L4.4 9Z"/></svg>`;
const COIN = `<svg class="pi" viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M8 1.5a6.5 6.5 0 1 0 .01 0ZM8 4.2 11.4 8 8 11.8 4.6 8Z"/></svg>`;
const STATE = { red: "survival gap", amber: "guide mods missing", ok: "on target" };

const doll = (under = "") => `<div class="equip">${under}${SLOTS.map(([id, name, ic, st, miss, price, how, cls]) => {
  const [x, y, w, h] = PANEL[id];
  return `<button class="slot ${st}${w < 150 ? " small" : ""}${id === "Ring 2" ? " on" : ""}" style="left:${pct(x, 1263)};top:${pct(y, 967)};width:${pct(w, 1263)};height:${pct(h, 967)}" aria-label="${name}: ${STATE[st]}${miss ? `, ${miss}` : ""}${price ? `, ${how} ${price}` : ""}"><span class="well"></span>${svg(ic, cls)}<span class="rim"></span><span class="gem"></span>${miss ? `<span class="miss">${miss}</span>` : ""}${price ? `<span class="price">${{ buy: COIN, craft: HAMMER, chance: DICE }[how]}<b>${price}</b></span>` : ""}</button>`;
}).join("")}</div>`;

const TAB = (names, on) => names.map((n) => `<a href="#"${n === on ? ' class="on" aria-current="page"' : ""}>${n}</a>`).join("");
const ALL = ["Augury", "Crafting", "Tree", "Guide", "Loot filter", "Settings"];
const header = (i) => `<header><div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 26 16 6l11 20Z"/><circle cx="16" cy="19" r="3.4"/><path d="M16 6v6"/></svg>Exile's Augury</div><span class="char">Level 58 Deadeye</span><nav><div class="main3">${TAB(["Augury", "Crafting", "Tree"], ALL[i])}</div>${TAB(ALL.slice(3), ALL[i])}</nav></header>`;
// stage path and core build: the same band on Augury, Crafting and Tree
const STAGES = [["done", "Acts 1 and 2", "Lv 24, done"], ["done", "Acts 3 and 4", "Lv 45, done"], ["here", "Campaign end / early maps", "You: Lv 58 of 65"], ["", "Maps", "Lv 65"], ["", "Endgame", "Lv 82"]];
const SUN = `<svg viewBox="0 0 44 44" aria-hidden="true"><path class="ray" d="${Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * 2 * Math.PI, q = i % 2 ? 17 : 21; return `M${(22 + 14 * Math.cos(t)).toFixed(1)} ${(22 + 14 * Math.sin(t)).toFixed(1)}L${(22 + q * Math.cos(t)).toFixed(1)} ${(22 + q * Math.sin(t)).toFixed(1)}`; }).join("")}"/><circle class="disc" cx="22" cy="22" r="11"/></svg>`;
const CORE = [["Passives", 74, 77], ["Ascendancy", 4, 6], ["Lightning Arrow", 13, 16], ["Support gems", 4, 5]];
const band = `<div class="band"><ol class="path" aria-label="Build stages">${STAGES.map(([c, n, l], i) => `<li class="${c}"${c === "here" ? ' aria-current="step"' : ""}><button class="node" aria-label="${n}, ${l}">${c === "here" ? SUN : ""}<b>${c === "done" ? "✓" : i + 1}</b></button><span class="pn">${n}</span><small>${l}</small></li>`).join("")}</ol><section class="core" aria-label="Core build">${CORE.map(([n, v, t]) => `<div><span>${n}</span><b>${v} of ${t}</b><i><u style="width:${(v / t) * 100}%"></u></i></div>`).join("")}</section></div>`;
const footer = `<footer><span>Fan-made, read-only tool. Not affiliated with or endorsed by Grinding Gear Games.</span><span>poe.ninja prices, 2 min old. 1 div = 250 ex</span></footer>`;

const orb = (n, name, ex) => `<li><span>${n} × ${name}</span><b>${ex}</b></li>`;
const need = (n, w, t) => `<li><span>${n}</span><i><u style="width:${w}%"></u></i><b>${t}</b></li>`;
const detail = `<section class="card"><div class="dh"><h2>Ring 2</h2><span class="state red">survival gap</span></div><p class="sub">Ghoul Band, Ruby Ring</p><ul class="needs">${need("Life", 26, "18 of 70")}${need("Cold resistance", 0, "0 of 30%")}${need("Lightning resistance", 33, "10 of 30%")}</ul>
<div class="ways"><div class="way best"><h3>Buy it</h3><label>Cheapest you saw<span class="inp"><input value="30" aria-label="Cheapest price you saw, in exalted">ex</span></label><button class="btn">Trade search</button></div><div class="way"><h3>Craft it</h3><strong>1 in 27</strong><p class="sub">per Exalted Orb (1 ex), and only for cold resistance</p></div></div>
<p class="note"><b class="say">Buy this one.</b> Life needs a second lucky orb.</p></section>`;
const todo = `<section class="card todo"><h2>Before Maps, do</h2><ol>${[["red", "Ring 2: life and resistances", "Survival", "30 ex"], ["perm", "Run the Trial of the Sekhemas", "Permanent, 2 ascendancy points", ""], ["corep", "Spend 3 passive points", "Core build, next: Attribute", ""], ["corep", "Level Lightning Arrow to 16", "Core build, now 13", ""], ["amber", "Helmet: evasion", "Gear, Greater Essence of Enhancement", "0.9 ex"], ["amber", "Boots: movement speed", "Gear, Exalted Orb", "1 in 5"]].map(([c, a, b, p]) => `<li class="${c}"><em></em><span>${a}<small>${b}</small></span><b>${p}</b></li>`).join("")}</ol></section>`;

const coach = (t) => `<div class="app ${t.cls ?? t.id}">${header(0)}<main>${band}<div class="board"><div class="gridwrap">${doll(t.under)}<div class="legend"><span><em class="k red"></em>survival gap</span><span><em class="k amber"></em>guide mods missing</span><span><em class="k ok"></em>on target</span><span>${HAMMER}sure craft</span><span>${DICE}rough chance per orb</span><span>${COIN}price to buy</span></div></div><aside>${todo}${detail}</aside></div></main>${footer}</div>`;

const mod = (side, tier, text, cls = "", st = "") => `<li class="${cls}"><span class="side">${side}</span><span class="t">${tier}</span><span class="m">${text}</span><span class="st">${st}</span></li>`;
const craft = (t) => `<div class="app ${t.cls ?? t.id}">${header(1)}<main class="craftmain">${band}<div class="craft"><div class="col"><section class="item"><div class="ihead"><h1>Ghoul Band</h1><span>Ruby Ring</span></div><div class="ibody"><p class="impl">+24% to Fire Resistance</p><hr><ul class="mods">${mod("Prefix", "T7", "+18 to maximum Life", "low", "step 1")}${mod("Prefix", "T4", "Adds 6 to 10 Cold Damage", "", "keep")}${mod("Prefix", "", "open", "open")}</ul><hr><ul class="mods">${mod("Suffix", "T6", "+10% to Lightning Resistance", "", "keep")}${mod("Suffix", "T5", "+14 to Dexterity", "", "keep")}${mod("Suffix", "", "+30% to Cold Resistance", "plan", "step 2")}</ul></div></section>
<div class="more"><section class="card second"><h2>Thief's Torment</h2><p>Example: you paste a unique</p><strong>3.3 ex</strong><p>Live from poe.ninja, down 88% this week</p></section><section class="card second"><h2>Magic helmet</h2><p>Example: an essence fixes it for sure</p><strong>0.9 ex</strong><p>Greater Essence of Enhancement adds 68–79% evasion</p></section></div></div><div class="col">
<section class="card"><h2>Price check</h2><div class="rows"><div class="r"><div><h3>Worth now</h3><p>Rares have no public price feed. Look up rings with these mods.</p></div><label><span class="inp"><input value="3" aria-label="Price you saw for this item">ex</span>you saw</label><button class="btn">Search similar</button></div><div class="r"><div><h3>Finished one</h3><p>Life 70+, cold 30%+, lightning 30%+</p></div><label><span class="inp"><input value="30" aria-label="Price you saw for a finished ring">ex</span>you saw</label><button class="btn">Search finished</button></div><div class="r"><div><h3>Craft it yourself</h3><p>Two lucky orbs needed, 13 ex each time you try both</p></div><strong>1 in 3,000</strong></div></div><p class="verdict no"><b>Buy it for 30 ex.</b> Don't spend orbs on this ring.</p></section>
<section class="card steps"><h2>Steps, if you craft anyway</h2><ol><li><em>1</em><div><b>Chaos Orb</b><span class="risk">can remove a good mod</span><p>Has to remove the life roll (1 of 4 mods), then roll life again (1 of 28).</p></div><div class="odds"><strong>1 in 112</strong><span>12 ex</span></div></li><li><em>2</em><div><b>Exalted Orb</b><span class="risk">random</span><p>Adds one mod. 27 can still roll, cold resistance is one of them.</p></div><div class="odds"><strong>1 in 27</strong><span>1 ex</span></div></li></ol><p class="note">Rough odds: the game hides how common each mod is, so every mod counts the same here.</p></section></div></div></main>${footer}</div>`;

const overlay = (t) => `<div class="scene ${t.cls ?? t.id}"><div class="ov open"><div class="ovin"><div class="bar"><span class="grip" aria-hidden="true"></span><span class="who">Level 58 of 65</span><span class="gaps"><em></em>6 gaps</span><kbd>Ctrl+Shift+O</kbd></div><dl><dt>Do</dt><dd>Run the Trial of the Sekhemas<small>2 ascendancy points behind the guide</small></dd><dt>Gear</dt><dd>Ring 2: life and cold resistance<small>Buy it: <b>30 ex</b></small></dd><dt>Skill</dt><dd>Lightning Arrow to 16<small>now 13</small></dd></dl></div></div>
<div class="ov line"><div class="ovin"><div class="bar"><span class="grip" aria-hidden="true"></span><span class="who main">Ring 2: life and cold resistance</span><b class="p">30 ex</b><span class="gaps"><em></em>6</span></div></div></div>
<div class="pills"><span class="pill eq"><b>Equip</b>Gale Loop<small>+31 life, +18% cold</small></span><span class="pill sell"><b>Sell</b>Thief's Torment<small>3 ex on poe.ninja</small></span></div></div>`;

// Draft C: an engraved star chart behind the grid.
const CX = 626, CY = 440, f = (n) => n.toFixed(1);
const ticks = (x, y, r, n, a, b, every) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI, q = r + (i % every ? a : b), c = Math.cos(t), s = Math.sin(t); return `M${f(x + r * c)} ${f(y + r * s)}L${f(x + q * c)} ${f(y + q * s)}`; }).join("");
const star = (x, y, r) => `M${Array.from({ length: 8 }, (_, i) => { const t = (i / 4) * Math.PI - Math.PI / 2, q = i % 2 ? r * 0.22 : r; return `${f(x + q * Math.cos(t))} ${f(y + q * Math.sin(t))}`; }).join("L")}Z`;
let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = 332;
const chart = (c) => `<svg class="chart" viewBox="0 0 1263 967" aria-hidden="true"><defs><radialGradient id="cg" cx="50%" cy="46%" r="62%"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset=".55" stop-color="${c.sky[1]}"/><stop offset="1" stop-color="${c.sky[2]}"/></radialGradient><clipPath id="cc"><circle cx="${CX}" cy="${CY}" r="404"/></clipPath></defs><rect width="1263" height="967" fill="url(#cg)"/>
${c.extra ?? ""}<g fill="none" stroke="${c.line}"><g stroke-opacity="${c.ring}" stroke-width="1.1"><circle cx="${CX}" cy="${CY}" r="404"/><circle cx="${CX}" cy="${CY}" r="430"/><circle cx="${CX}" cy="${CY}" r="470"/><path d="${ticks(CX, CY, 404, 360, 7, 13, 5)}${ticks(CX, CY, 430, 72, 12, 40, 6)}"/></g>
<g stroke-opacity="${c.web}" clip-path="url(#cc)">${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${CX}" cy="${CY + 700 - i * 60}" r="${560 - i * 34}"/><circle cx="${CX}" cy="${CY - 120 + i * 34}" r="${70 + i * 46}"/>`).join("")}<path d="M${CX} ${CY - 470}V${CY + 470}M${CX - 470} ${CY}H${CX + 470}M${CX - R} ${CY - R}L${CX + R} ${CY + R}M${CX + R} ${CY - R}L${CX - R} ${CY + R}"/></g>
<g stroke-opacity=".38"><path d="M16 16H1247V951H16ZM24 24H1239V943H24Z"/>${[[24, 24, 1, 1], [1239, 24, -1, 1], [24, 943, 1, -1], [1239, 943, -1, -1]].map(([x, y, a, b]) => `<g transform="translate(${x} ${y}) scale(${a} ${b})"><path d="M0 74C34 72 72 34 74 0M0 92C44 90 90 44 92 0M0 0L58 58"/><circle cx="66" cy="66" r="9"/><path d="${ticks(66, 66, 12, 16, 5, 10, 2)}"/></g>`).join("")}</g></g>
<g fill="${c.star}">${Array.from({ length: 120 }, () => `<circle cx="${f(rnd() * 1223 + 20)}" cy="${f(rnd() * 927 + 20)}" r="${f(0.6 + rnd() * 1.3)}" opacity="${f(0.2 + rnd() * 0.6)}"/>`).join("")}${[[60, 560], [200, 640], [1100, 560], [1190, 700], [70, 820], [1170, 860], [440, 60], [850, 70], [420, 250], [1060, 780], [170, 880]].map(([x, y]) => `<path d="${star(x, y, 10)}" opacity=".75"/>`).join("")}</g>
</svg>`;
export const cornerSvg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" viewBox="0 0 90 90" fill="none" stroke="${c}"><path d="M30 1.5H60M30 88.5H60M1.5 30V60M88.5 30V60M30 5.5H60M30 84.5H60M5.5 30V60M84.5 30V60"/>${[[0, 0, 1, 1], [90, 0, -1, 1], [0, 90, 1, -1], [90, 90, -1, -1]].map(([x, y, a, b]) => `<g transform="translate(${x} ${y}) scale(${a} ${b})"><path d="M30 1.5H12C12 8 8 12 1.5 12V30M30 5.5H17C16 12 12 16 5.5 17V30"/><path d="M5 1 6.2 3.8 9 5 6.2 6.2 5 9 3.8 6.2 1 5 3.8 3.8Z" fill="${c}" stroke="none"/></g>`).join("")}</svg>`;
const corner = (c) => `url("data:image/svg+xml,${encodeURIComponent(cornerSvg(c))}")`;

// gold leaf: the band between the two outer rings, and a disc behind each corner sun
const LEAF = `<defs><linearGradient id="lf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2dc98"/><stop offset=".45" stop-color="#b4873a"/><stop offset=".6" stop-color="#7a5a22"/><stop offset="1" stop-color="#d9b35c"/></linearGradient></defs><circle cx="${CX}" cy="${CY}" r="417" fill="none" stroke="url(#lf)" stroke-width="26" opacity=".2"/>${[[90, 90], [1173, 90], [90, 877], [1173, 877]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#lf)"/>`).join("")}`;

const own = (fn) => (t) => fn({ band, SUN, shell: (i, body) => `<div class="app ${t.cls ?? t.id}">${header(i)}<main>${body}</main>${footer}</div>` });

const THEMES = [
  { id: "A", under: "", font: "Marcellus+SC&family=Alegreya+Sans:wght@400;500;700", grad: ["#d9c08e", "#6e5733"] },
  { id: "B", under: "", font: "IM+Fell+DW+Pica+SC&family=Alegreya+Sans:wght@400;500;700", grad: ["#b9c6d0", "#48545f"] },
  { id: "C", under: chart({ sky: ["#1a2233", "#0e131d", "#080a10"], line: "#c9a45c", ring: 0.5, web: 0.24, star: "#e9d6a6" }), font: "Marcellus&family=Alegreya+Sans:wght@400;500;700", grad: ["#2a3346", "#131926"] },
  // D: the design of C in the colours of A: warm stone, bronze lines, gold leaf.
  { id: "D", cls: "C D", under: chart({ sky: ["#4a443a", "#27231c", "#100e0b"], line: "#d9b36a", ring: 0.62, web: 0.3, star: "#f6dfa2", extra: LEAF }), font: "Marcellus&family=Marcellus+SC&family=Alegreya+Sans:wght@400;500;700", grad: ["#57472c", "#231b10"], corners: { CORNER_GOLD: "#c79a55", CORNER_RED: "#f0684e", CORNER_AMBER: "#eeb04c", CORNER_DIM: "#8a6b38" } },
];
export const colours = { CORNER_GOLD: "#c9a45c", CORNER_RED: "#ff7c69", CORNER_AMBER: "#f0b660", CORNER_DIM: "#8d7748" };
const base = read("base.css") + read("tabs.css");
export const pages = THEMES.flatMap((t) => {
  const css = base + [...new Set((t.cls ?? t.id).split(" "))].map((c) => read(`${c.toLowerCase()}.css`)).join("\n").replace(/CORNER_[A-Z]+/g, (k) => corner((t.corners ?? colours)[k]));
  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="ig" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${t.grad[0]}"/><stop offset="1" stop-color="${t.grad[1]}"/></linearGradient><linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e4a6"/><stop offset="1" stop-color="#b9893b"/></linearGradient><filter id="em" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".09 .05" numOctaves="4" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .16 0 0 0 0" result="na"/><feComposite in="b" in2="na" operator="arithmetic" k2="1" k3=".55" result="h"/><feDiffuseLighting in="h" surfaceScale="7" diffuseConstant="1.25" lighting-color="#fff" result="d"><feDistantLight azimuth="240" elevation="42"/></feDiffuseLighting><feBlend mode="multiply" in="SourceGraphic" in2="d" result="m"/><feSpecularLighting in="h" surfaceScale="6" specularConstant=".55" specularExponent="22" lighting-color="#fff6df" result="sp"><feDistantLight azimuth="240" elevation="48"/></feSpecularLighting><feComposite in="m" in2="sp" operator="arithmetic" k2="1" k3=".8" result="o"/><feComposite in="o" in2="SourceAlpha" operator="in"/></filter></defs></svg>`;
  return [["grid", coach], ["overlay", overlay], ["crafting", craft], ...(t.id === "D" ? [["tree", own(tree)], ["guide", own(guide)], ["filter", own(filter)], ["settings", own(settings)]] : [])].map(([n, fn]) => ({ id: t.id, kind: n, name: `${t.id.toLowerCase()}-${n}`, css, font: `https://fonts.googleapis.com/css2?family=${t.font}&display=swap`, body: defs + fn(t) }));
});
for (const p of pages) writeFileSync(new URL(`./${p.name}.html`, import.meta.url), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${p.name}</title><link rel="stylesheet" href="${p.font}"><style>${p.css}</style></head><body>${p.body}</body></html>`);
