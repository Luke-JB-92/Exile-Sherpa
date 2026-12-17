import { Fragment, useState } from "react";
import type { CraftSlot } from "@exile-sherpa/core";
import type { CraftView, SherpaCommand, ViewState } from "../shared/types";
import { PANEL, box } from "./panel";

const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);
const RARITY: Record<string, string> = { Normal: "r-normal", Magic: "r-magic", Rare: "r-rare", Unique: "r-unique" };
/** Labels for the mini doll's small slots (full name on hover). */
const SHORT: Record<string, string> = { "Weapon 1": "Main", "Weapon 2": "Off", "Flask 1": "F1", "Flask 2": "F2", Amulet: "Amu", "Ring 1": "R1", "Ring 2": "R2", "Charm 1": "C1", "Charm 2": "C2", "Charm 3": "C3", "Body Armour": "Body" };
const RISK = { safe: "no risk", gamble: "random", risky: "can remove a good mod" } as const;

export function CraftingTab({ s }: { s: ViewState }) {
  const c = s.craft;
  const level = s.character?.liveLevel ?? s.character?.codeLevel ?? 1;
  const equipped = (s.doll ?? []).filter((d) => d.item);
  return (
    <div className="craft-page">
      <div className="craft-top">
        <aside className="craft-side">
          <div className="card craft-live">
            <span className="craft-live-title">
              <span className={c?.source === "copied" ? "dot on" : "dot"} />
              Live from your stash
            </span>
            <span className="muted">
              Put the item in the middle slot of your Currency tab. After each orb, hover it and press Ctrl+C: the board updates and ticks the step off.
            </span>
            {c?.copiedAt && <span className="small muted">Last copy {new Date(c.copiedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
            {c?.change && <span className="small craft-change">{c.change}</span>}
          </div>
          {equipped.length > 0 && (
            <div className="card craft-pick">
              <span className="small muted">Or plan an item you wear</span>
              <div className="equip mini">
                {(s.doll ?? []).map((d) => {
                  const at = PANEL[d.slot];
                  if (!at) return null;
                  const on = c?.source === "equipped" && c.slot === d.slot;
                  return (
                    <button
                      key={d.slot}
                      className={`eslot st-${d.state}${on ? " on" : ""}`}
                      style={box(at)}
                      title={d.slot}
                      aria-pressed={on}
                      disabled={!d.item}
                      onClick={() => void send({ type: "craft:pick", slot: d.slot })}
                    >
                      {d.icon && <img className="eslot-icon" src={d.icon.url} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} />}
                      <span className="mini-cap">{SHORT[d.slot] ?? d.slot}</span>
                    </button>
                  );
                })}
              </div>
              {c?.source === "equipped" && c.slot && <span className="small muted">Planning: {c.slot}</span>}
            </div>
          )}
          <div className="card craft-pick">
            <span className="small muted">Budget</span>
            <div className="seg">
              {(["cheap", "safe", "best"] as const).map((b) => (
                <button key={b} className={(c?.budget ?? "safe") === b ? "on" : ""} onClick={() => void send({ type: "craft:budget", budget: b })}>
                  {b === "cheap" ? "Cheap" : b === "safe" ? "Safe" : "Best"}
                </button>
              ))}
            </div>
            <span className="small muted">
              {(c?.budget ?? "safe") === "cheap" ? "Campaign currency only: no Greater essences, no omens." : (c?.budget ?? "safe") === "safe" ? "Essences where they exist, no omens." : "Adds omens that steer the Exalted and Chaos Orbs."}
            </span>
          </div>
          <div className="card craft-pick">
            <span className="small muted">Tiers</span>
            <span className="small">T1 is the best roll, like in game. Ctrl+Alt+C copies the game's own tiers; with plain Ctrl+C Augury works them out from the value.</span>
          </div>
        </aside>
        <section className="craft-main">
          {c ? (
            <>
              <ItemTooltip c={c} />
              {c.plan.blocked ? (
                <div className="card muted">{c.plan.blocked}</div>
              ) : (
                <>
                  <CurrencyPath c={c} />
                  <ol className="craft-steps">
                    {c.plan.steps.map((st, i) => (
                      <li key={i} className={i === 0 ? "card first" : "card"}>
                        <span className="craft-num">{i + 1}</span>
                        <div>
                          <div className="craft-step-head">
                            <b>
                              {st.currency}
                              {st.count > 1 ? ` ×${st.count}` : ""}
                            </b>
                            <span className={`craft-risk ${st.risk}`}>{RISK[st.risk]}</span>
                          </div>
                          <div className="soft">{st.text}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {c.plan.notes.map((n) => (
                    <div key={n} className="small muted">
                      {n}
                    </div>
                  ))}
                </>
              )}
            </>
          ) : (
            <div className="card craft-empty">
              <b>Ctrl+C an item in game</b>
              <span className="muted">Its prefixes, suffixes and tiers show here, with the orbs that get it to what your guide wants.</span>
            </div>
          )}
        </section>
      </div>
      <CraftTutorial level={level} />
    </div>
  );
}

/** The item drawn like the game's Ctrl+Alt+C tooltip (our own CSS, no game art), with the planned and open slots added. */
function ItemTooltip({ c }: { c: CraftView }) {
  const it = c.item;
  const row = (label: string, s: CraftSlot, i: number) => (
    <div key={label + i} className={`tt-row ${s.state}${s.state === "have" && s.step ? " target" : ""}`}>
      <span className="tt-label">{i === 0 ? label : ""}</span>
      <span className="tt-text">
        {s.state === "open" ? `open ${label.toLowerCase()}` : s.text}
        {s.kind && <span className="tt-kind">{s.kind}</span>}
        {s.state === "have" && s.step && <span className="tt-kind tt-step">step {s.step}</span>}
      </span>
      <span className="tt-tier" title={s.best && s.tier && s.best < s.tier ? `Item level ${it.itemLevel} allows up to T${s.best}` : s.name}>
        {s.state === "planned" ? `step ${s.step ?? "?"}` : s.tier ? `T${s.tier}` : ""}
      </span>
    </div>
  );
  return (
    <div className="tt">
      <div className={`tt-head ${RARITY[it.rarity] ?? "r-normal"}`}>
        {it.name && <div>{it.name}</div>}
        <div>{it.baseType}</div>
      </div>
      <div className="tt-props">
        <div>
          <span className="tt-key">{c.slot ?? it.itemClass ?? "Item"}</span>: Item Level {it.itemLevel ?? "?"}
        </div>
        <div>
          <span className="tt-key">Quality</span>: +{it.quality ?? 0}%
        </div>
      </div>
      <div className="tt-sep" />
      {it.implicits.map((t, i) => (
        <div key={t} className="tt-row have">
          <span className="tt-label">{i === 0 ? "Implicit" : ""}</span>
          <span className="tt-text">{t}</span>
          <span className="tt-tier" />
        </div>
      ))}
      {it.uniqueMods?.map((m, i) => (
            <div key={m.text + i} className="tt-row have unique">
              <span className="tt-label" />
              <span className="tt-text">{m.text}</span>
              <span className="tt-tier" title="Where it rolled in its range (Ctrl+Alt+C)">{m.roll !== undefined ? `${Math.round(m.roll * 100)}%` : ""}</span>
            </div>
          ))}
      {c.plan.prefixes.map((s, i) => row("Prefix", s, i))}
      {c.plan.suffixes.map((s, i) => row("Suffix", s, i))}
      {it.corrupted && <div className="tt-corrupted">Corrupted</div>}
      {c.plan.prefixes.concat(c.plan.suffixes).some((s) => s.state === "planned") && (
        <div className="tt-legend">
          <span className="tt-key-planned">Gold</span>: what your guide still wants, and the step that adds it
        </div>
      )}
    </div>
  );
}

/** The currencies in the order to use them, with your counted stacks. */
function CurrencyPath({ c }: { c: CraftView }) {
  if (!c.path.length) return null;
  const used: Record<string, number> = {};
  return (
    <div className="craft-path">
      {c.path.map((p, i) => {
        const need = (used[p.currency] = (used[p.currency] ?? 0) + p.count);
        const short = p.have !== undefined && p.have < need;
        return (
          <Fragment key={i}>
            {i > 0 && <span className="muted craft-arrow">→</span>}
            <div className="craft-path-item">
              <div className={i === 0 ? "craft-orb first" : "craft-orb"} title={p.currency}>
                {p.icon ? <img src={p.icon} alt={p.currency} /> : <span>{p.currency.split(" ").slice(-1)[0].slice(0, 3)}</span>}
                {p.count > 1 && <em>×{p.count}</em>}
              </div>
              <span className={short ? "small red" : "small muted"}>{p.have === undefined ? "?" : short ? `have ${p.have}, need ${need}` : `have ${p.have}`}</span>
            </div>
          </Fragment>
        );
      })}
      <span className="small muted craft-path-tip">Ctrl+C a stack in your Currency tab to count it</span>
    </div>
  );
}

const STAGES = [
  {
    id: "campaign",
    name: "Campaign",
    text: "Don't spend much. Transmute and Augment good bases, then a Lesser or normal Essence for the stat you need (life, a resistance, weapon damage) instead of a Regal. Whetstones and Scraps to 20%.",
    keep: "Keep: Exalted, Chaos and Divine Orbs. No Greater or Perfect orbs on low item level bases.",
  },
  {
    id: "maps",
    name: "Early maps",
    text: "Craft on item level 65+ bases. Greater Essence for a sure third mod, Exalted Orbs with Sinistral or Dextral omens, a bone in the last open slot.",
    keep: "New: Greater essences, Exaltation omens, Preserved bones, catalysts.",
  },
  {
    id: "endgame",
    name: "Endgame",
    text: "Perfect orbs on item level 82 bases, Regal first when a Perfect Essence is planned, Whittling or Erasure Chaos to fix one mod, Fracturing Orb on exactly 4 mods.",
    keep: "Big spends: check trade first. Vaal Orb only as the very last step.",
  },
];

const LOOKUP: Record<string, { cols: string[]; rows: string[][]; note?: string }> = {
  Orbs: {
    cols: ["Currency", "Works on", "Does"],
    rows: [
      ["Scroll of Wisdom", "Unidentified", "Identifies the item"],
      ["Orb of Transmutation", "Normal", "Magic with 1 mod (Greater / Perfect: only higher mod levels)"],
      ["Orb of Augmentation", "Magic, 1 mod", "Adds a 2nd mod"],
      ["Regal Orb", "Magic", "Rare, keeps the mods, adds 1"],
      ["Orb of Alchemy", "Normal or magic", "Rare with 4 random mods; old mods are lost"],
      ["Exalted Orb", "Rare with room", "Adds 1 random mod"],
      ["Chaos Orb", "Rare", "Removes 1 random mod, adds 1 random mod"],
      ["Orb of Annulment", "Magic or rare", "Removes 1 random mod"],
      ["Divine Orb", "Any, also uniques", "Rerolls the numbers inside each tier"],
      ["Fracturing Orb", "Rare, 4+ mods it can fracture", "Locks 1 random mod for good"],
      ["Artificer's Orb", "Weapons, armour", "Adds a rune socket (10 shards = 1 orb)"],
      ["Orb of Chance", "Normal", "Random unique of that base, or destroys it"],
      ["Vaal Orb", "Most items", "Corrupts: random result, no more crafting after"],
      ["Hinekora's Lock", "Any craftable", "Shows the next currency's result before you commit"],
    ],
  },
  Essences: {
    cols: ["Essence", "Adds", "On"],
    rows: [
      ["the Body", "Maximum Life", "Armour, belts, jewellery"],
      ["the Mind", "Maximum Mana", "Belt, boots, gloves, helmet, jewellery"],
      ["Enhancement", "% Armour / Evasion / Energy Shield", "Armour"],
      ["Insulation / Thawing / Grounding", "Fire / Cold / Lightning resistance", "Armour, belts, jewellery"],
      ["Ruin", "Chaos resistance", "Armour, belts, jewellery"],
      ["Abrasion / Flames / Ice / Electricity", "Added physical / fire / cold / lightning damage", "Martial weapons"],
      ["Haste", "Attack speed", "Weapons"],
      ["Battle", "Accuracy", "Martial weapons (Greater: gloves, quivers too)"],
      ["Sorcery / Alacrity", "Spell damage / cast speed", "Wands, foci, staves"],
      ["Seeking", "Critical hit chance", "Weapons, foci"],
      ["the Infinite", "Strength, Dexterity or Intelligence", "Equipment"],
      ["Opulence", "Item rarity", "Boots, gloves, helmet, jewellery"],
      ["Command", "Allies' damage", "Sceptres"],
    ],
    note: "Lesser, normal and Greater work on magic items: rare plus the essence's mod for sure. Perfect and corrupted essences work on rares: they remove a random mod first. Only one essence mod (crafted mod) per item.",
  },
  Omens: {
    cols: ["Omen", "Changes", "Effect"],
    rows: [
      ["Sinistral / Dextral Exaltation", "Exalted Orb", "Adds only a prefix / only a suffix"],
      ["Greater Exaltation", "Exalted Orb", "Adds two mods"],
      ["Whittling", "Chaos Orb", "Removes the lowest-level mod"],
      ["Sinistral / Dextral Erasure", "Chaos Orb", "Removes only a prefix / suffix"],
      ["Sinistral / Dextral Annulment", "Orb of Annulment", "Removes only a prefix / suffix"],
      ["Sinistral / Dextral Crystallisation", "Perfect Essence, Alloy", "Removes only a prefix / suffix first"],
      ["Light", "Orb of Annulment", "Removes only the desecrated mod"],
      ["Abyssal Echoes", "Well of Souls", "Rerolls the 3 desecrated options once"],
      ["Sinistral / Dextral Necromancy", "Bones", "Desecrates only a prefix / suffix"],
      ["Putrefaction", "Bones", "Replaces all mods with up to 6 hidden desecrated mods and corrupts: a big gamble"],
    ],
    note: "Right-click an omen in your inventory before the orb. The next matching orb uses it up.",
  },
  Abyss: {
    cols: ["Bone", "Works on", "Note"],
    rows: [
      ["Gnawed Jawbone / Rib / Collarbone", "Rare weapon or quiver / armour / jewellery and belts", "Item level 64 or lower"],
      ["Preserved Jawbone / Rib / Collarbone", "Same", "Any item level"],
      ["Ancient Jawbone / Rib / Collarbone", "Same", "Only mods of level 40+"],
      ["Preserved Cranium", "Rare jewel", ""],
    ],
    note: "A bone adds a hidden desecrated mod in an open slot (on a full item it removes a random mod first). Reveal it at the Well of Souls: pick 1 of 3. One desecrated mod per item, and it can't be fractured.",
  },
  Rules: {
    cols: ["Rule", "Detail"],
    rows: [
      ["Room", "Magic: 1 prefix + 1 suffix. Rare: 3 + 3. Rare jewels: 2 + 2. Hybrid mods take one slot."],
      ["Item level", "A tier can roll only if its mod level is at or below the item level. T1 is the best."],
      ["Crafted mod", "One per item (essences, alloys). A Greater Essence blocks a later Perfect one."],
      ["Quality", "Class currency to 20%: Whetstone (martial weapons), Etcher (caster weapons), Scrap (armour). Catalysts on jewellery."],
      ["Corrupted", "No more orbs. Runes can still go into empty sockets."],
      ["Fractured", "Can't be removed or rerolled."],
    ],
  },
  Mistakes: {
    cols: ["Don't", "Because"],
    rows: [
      ["Regal a magic item with 1 mod", "It ends as a rare with only 2 mods: Augment first"],
      ["Alchemy a good magic item", "It deletes the mods: use a Regal or Essence"],
      ["Greater Essence when a Perfect one is planned", "It takes the one crafted slot"],
      ["Greater / Perfect orbs on low item level", "Few or no mods can roll"],
      ["A bone on a full item expecting an add", "It removes a random mod first"],
      ["Vaal before quality and sockets", "The item is locked after"],
    ],
  },
};

function CraftTutorial({ level }: { level: number }) {
  const [tab, setTab] = useState<keyof typeof LOOKUP>("Orbs");
  const here = level >= 80 ? "endgame" : level >= 65 ? "maps" : "campaign";
  const t = LOOKUP[tab];
  return (
    <section className="craft-tut">
      <h2>How to craft at your stage</h2>
      <div className="craft-stages">
        {STAGES.map((st) => (
          <div key={st.id} className={st.id === here ? "card here" : "card"}>
            <div className="craft-stage-head">
              <b>{st.name}</b>
              {st.id === here && <span className="gold small">you are here</span>}
            </div>
            <span className="soft">{st.text}</span>
            <span className="small muted">{st.keep}</span>
          </div>
        ))}
      </div>
      <div className="craft-lookup-tabs">
        <span className="small muted">Look up</span>
        {Object.keys(LOOKUP).map((k) => (
          <button key={k} className={k === tab ? "chip on" : "chip"} onClick={() => setTab(k)}>
            {k}
          </button>
        ))}
      </div>
      <table className="craft-table">
        <thead>
          <tr>
            {t.cols.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r) => (
            <tr key={r[0]}>
              {r.map((v, i) => (i === 0 ? <th key={i} scope="row">{v}</th> : <td key={i}>{v}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
      {t.note && <p className="small muted">{t.note}</p>}
      <p className="small muted">PoE2 1.0 rules, checked against patch notes, poe2db and 1.0 guides (December 2026). Mod tiers from Path of Building's game data.</p>
    </section>
  );
}
