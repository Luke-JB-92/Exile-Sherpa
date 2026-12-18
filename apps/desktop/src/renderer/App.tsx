import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { SherpaCommand, Settings, ViewState } from "../shared/types";
import type { LootFilterRules, Strictness } from "@exile-sherpa/core";
import logoUrl from "../../branding/logo.svg";
import { CraftingTab } from "./crafting";
import { PANEL, box } from "./panel";
import { TreeTab } from "./tree";

type Tab = "coach" | "craft" | "tree" | "guide" | "filter" | "settings";
const TABS: Tab[] = ["coach", "craft", "tree", "guide", "filter", "settings"];
const TAB_NAME: Record<Tab, string> = { coach: "Augury", craft: "Crafting", tree: "Tree", guide: "Guide", filter: "Loot filter", settings: "Settings" };
const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

/** Reads Maxroll .build files picked or dropped by the user and hands them to the engine. */
async function importBuildFiles(list: FileList | null | undefined) {
  const picked = Array.from(list ?? []).filter((f) => /\.(build|json)$/i.test(f.name));
  if (picked.length) void send({ type: "guide:import", files: await Promise.all(picked.map(async (f) => ({ name: f.name, text: await f.text() }))) });
}

export function App() {
  const [state, setState] = useState<ViewState | null>(null);
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get("tab") as Tab) || "coach");
  const [laterFor, setLaterFor] = useState<string>(); // update banner hidden for this version until the next start
  useEffect(() => {
    void window.sherpa.getState().then(setState);
    return window.sherpa.onState(setState);
  }, []);
  // Ctrl+1..6 switch tabs inside this window (Augury and Crafting get switched a lot).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = TABS[Number(e.key) - 1];
      if (e.ctrlKey && !e.shiftKey && !e.altKey && t) {
        e.preventDefault();
        setTab(t);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!state) return <div className="loading">Loading…</div>;
  return (
    <div
      className="app"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void importBuildFiles(e.dataTransfer.files);
      }}
    >
      <header className="top">
        <span className="brand">
          <img className="logo" src={logoUrl} alt="" width={28} height={28} />
          Exile's Augury
        </span>
        <span
          className="who"
          title={
            [
              state.character?.liveLevel && `Level from Client.txt. Your Path of Building build says level ${state.character.codeLevel}.`,
              state.character?.livePassives && `${state.character.livePassives} passive change(s) from Client.txt since your last Path of Building save are counted.`,
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
        >
          {whoLine(state)}
        </span>
        <nav>
          <div className="tabs-main">
            {TABS.slice(0, 3).map((t, i) => (
              <button key={t} className={tab === t ? "tab main active" : "tab main"} title={`Ctrl+${i + 1}`} onClick={() => setTab(t)}>
                {TAB_NAME[t]}
              </button>
            ))}
          </div>
          {TABS.slice(3).map((t, i) => (
            <button key={t} className={tab === t ? "tab active" : "tab"} title={`Ctrl+${i + 4}`} onClick={() => setTab(t)}>
              {TAB_NAME[t]}
            </button>
          ))}
        </nav>
      </header>
      {state.update && (state.update.ready || !state.update.installed) && laterFor !== state.update.version && (
        <div className="update-bar" role="status">
          <span>
            {state.update.ready ? `Exile's Augury ${state.update.version} is ready to install.` : `Exile's Augury ${state.update.version} is out.`}
          </span>
          {state.update.ready ? (
            <button className="primary" onClick={() => send({ type: "update:install" })}>Restart now</button>
          ) : (
            <button className="primary" onClick={() => send({ type: "open:url", url: "https://github.com/Luke-JB-92/Exiles-Augury/releases/latest" })}>Download ↗</button>
          )}
          <button className="ghost" onClick={() => setLaterFor(state.update!.version)}>Later</button>
        </div>
      )}
      <main className={tab === "coach" ? "main-coach" : "main-page"}>
        {state.pendingPob && <PobPrompt summary={state.pendingPob.summary} />}
        {state.errors.length > 0 && (
          <div className="banner error">
            {state.errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        {tab === "coach" && <Coach s={state} goGuide={() => setTab("guide")} goCraft={() => setTab("craft")} />}
        {tab === "craft" && <CraftingTab s={state} />}
        {tab === "tree" && <TreeTab s={state} />}
        {tab === "guide" && <GuideTab s={state} />}
        {tab === "filter" && <LootFilterTab s={state} />}
        {tab === "settings" && <SettingsTab s={state} />}
      </main>
      <footer className="notice">
        <span>Fan-made, read-only tool. Not affiliated with or endorsed by Grinding Gear Games.</span>
        <span className="status-line">
          Prices: {priceLabel(state)} · Client.txt: {state.log.found ? `watching${state.log.activeChar ? ` (${state.log.activeChar})` : ""}` : "not found"}
          {state.hotkeyError && <span className="warn"> · {state.hotkeyError}</span>}
          {state.keyListenError && <span className="warn"> · {state.keyListenError}</span>}
        </span>
      </footer>
    </div>
  );
}

/** Header line, with the live level from Client.txt first when it is higher than PoB's. */
function whoLine(s: ViewState): string {
  const c = s.character;
  if (!c) return "No character yet";
  const sum = c.liveLevel ? c.summary.replace(/^Level \d+/, `Level ${c.liveLevel}`) : c.summary;
  return sum.replace(/ \((.*)\)$/, " · $1") + (c.liveLevel ? " · live" : "");
}

function PobPrompt({ summary }: { summary: string }) {
  const [label, setLabel] = useState("");
  return (
    <div className="banner prompt">
      <div className="prompt-title">Path of Building code copied</div>
      <div className="muted">{summary}</div>
      <div className="row">
        <button className="primary" onClick={() => send({ type: "pob:use", as: "character" })}>
          Use as character
        </button>
        <input placeholder="Stage label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <button onClick={() => send({ type: "pob:use", as: "stage", label })}>Add as guide stage</button>
        <button className="ghost" onClick={() => send({ type: "pob:dismiss" })} title="Ignore">
          ✕
        </button>
      </div>
    </div>
  );
}

const SLOT_NAME: Record<string, string> = { "Weapon 1": "Weapon", "Weapon 2": "Off hand", "Body Armour": "Body" };
const STATE_TEXT = { survival: "survival gap", mods: "guide mods missing", ok: "on target" } as const;
const TIER_TAG: Record<number, [string, string]> = {
  1: ["SURVIVAL", "red"],
  2: ["PERMANENT", "orange"],
  3: ["CORE BUILD", "blue"],
  4: ["GEAR", "green"],
  5: ["NEXT STAGE", "gold"],
};
const KIND: Record<string, [string, string]> = { Equip: ["EQUIP", "green"], Sell: ["SELL", "yellow"], "Craft base": ["CRAFT", "blue"], Salvage: ["SALVAGE", "salvage"], Disenchant: ["DISENCHANT", "salvage"], Vendor: ["VENDOR", "salvage"], Keep: ["KEEP", "blue"] };
type V = ViewState["recentVerdicts"][number];

function Coach({ s, goGuide, goCraft }: { s: ViewState; goGuide: () => void; goCraft: () => void }) {
  const doll = s.doll;
  const firstGap = doll?.find((d) => d.state !== "ok")?.slot ?? "Helmet";
  const [slot, setSlot] = useState<string>();
  const [picked, setPicked] = useState(0);
  const newest = s.recentVerdicts[0];
  useEffect(() => {
    // A newly copied item: show it and select its slot on the doll.
    setPicked(0);
    if (newest?.slot && doll?.some((d) => d.slot === newest.slot)) setSlot(newest.slot);
  }, [newest?.at]);
  const cur = doll?.find((d) => d.slot === (slot ?? firstGap));
  const ready = !!(s.character && s.guide.stages.length && doll && cur);
  return (
    <div className="coach">
      {s.hint && (
        <div className="banner hint">
          <span>{s.hint}</span>
          <button className="ghost" onClick={() => send({ type: "hint:dismiss" })}>
            ✕
          </button>
        </div>
      )}
      {s.guide.stages.length > 0 && <StagePath s={s} />}
      {ready ? (
        <div className="board">
          <div className="gear-col">
            <section className="card equip-card">
              <EquipPanel s={s} cur={cur!.slot} pick={setSlot} />
              <div className="legend">
                <span><i className="sw red" /> survival gap</span>
                <span><i className="sw orange" /> guide mods missing</span>
                <span><i className="sw green" /> on target</span>
              </div>
              <GearCheckBar s={s} />
            </section>
            <SlotDetail
              d={cur!}
              onCraft={() => {
                void send({ type: "craft:pick", slot: cur!.slot });
                goCraft();
              }}
            />
          </div>
          <div className="side-col">
            <Todo s={s} pickSlot={setSlot} />
            <VendorBar v={s.vendor} />
          </div>
        </div>
      ) : null}
      {(!ready || !s.settings.onboardingDone) && <GettingStarted s={s} goGuide={goGuide} canHide={ready} />}
      <Inventory
        verdicts={s.recentVerdicts}
        picked={Math.min(picked, Math.max(0, s.recentVerdicts.length - 1))}
        pick={(i) => {
          setPicked(i);
          const v = s.recentVerdicts[i];
          if (v?.slot && doll?.some((d) => d.slot === v.slot)) setSlot(v.slot);
        }}
        goCraft={goCraft}
      />
    </div>
  );
}

/**
 * Where each slot sits in the game's equipment panel, in % of the panel (measured on a 1263 x 967
 * screenshot of it). Drawn with CSS only, no game art.
 */

/** "2 missing" for slots too small for the mod names. */
function missingCount(d: NonNullable<ViewState["doll"]>[number]) {
  const n = d.bars.length + d.checks.filter((c) => !c.met && !c.optional).length;
  return n ? `${n} missing` : d.short;
}

/** The equipment panel as in game: each slot in its place, its border coloured by what the guide still wants. */
function EquipPanel({ s, cur, pick }: { s: ViewState; cur: string; pick: (slot: string) => void }) {
  return (
    <div className="equip">
      {s.doll!.map((d) => {
        const at = PANEL[d.slot];
        if (!at) return null;
        const tipSide = at[0] > 600 ? " tip-left" : "";
        const tipUp = at[1] > 450 ? " tip-up" : "";
        return (
          <button
            key={d.slot}
            className={`eslot st-${d.state}${d.slot === cur ? " on" : ""}${tipSide}${tipUp}`}
            style={box(at)}
            aria-pressed={d.slot === cur}
            aria-label={`${SLOT_NAME[d.slot] ?? d.slot}: ${d.short}`}
            onClick={() => pick(d.slot)}
          >
            {d.icon && (
              <img className={`eslot-icon${d.icon.target ? " target" : ""}`} src={d.icon.url} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} />
            )}
            {!d.icon && <span className="eslot-empty">{SLOT_NAME[d.slot] ?? d.slot}</span>}
            {d.state !== "ok" && <span className="eslot-cap">{at[2] < 150 ? missingCount(d) : d.short}</span>}
            {s.gearCheck.equipped.includes(d.slot) && <span className="tile-flag" title="From your gear check (Ctrl+C), not from Path of Building">Ctrl+C</span>}
            {d.tooltip && <ItemTooltip t={d.tooltip} />}
          </button>
        );
      })}
    </div>
  );
}

/** Vendor search: what this stage still misses, as a search for vendor windows; two versions. */
function VendorBar({ v }: { v?: ViewState["vendor"] }) {
  const [mode, setMode] = useState<"levelling" | "key">("levelling");
  const [copied, setCopied] = useState(false);
  const text = v?.[mode] ?? "";
  return (
    <section className="card vendor">
      <div className="vendor-head">
        <h2>Vendor search</h2>
        <div className="seg" role="group" aria-label="Search version">
          <button className={mode === "levelling" ? "on" : ""} aria-pressed={mode === "levelling"} onClick={() => setMode("levelling")}>
            Levelling
          </button>
          <button className={mode === "key" ? "on" : ""} aria-pressed={mode === "key"} onClick={() => setMode("key")}>
            Key upgrades
          </button>
        </div>
        <button
          className="primary"
          disabled={!text}
          onClick={() =>
            void navigator.clipboard.writeText(text).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            })
          }
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {text ? <code className="vendor-str">{text}</code> : <span className="muted">Nothing missing for this stage.</span>}
      <span className="muted small-text">
        {mode === "levelling" ? "Broad: any useful stat for levelling." : "Strict: only what this stage's guide asks for."} Paste it into a vendor window's search box; matching items light up.
      </span>
    </section>
  );
}

const RARITY_CLASS: Record<string, string> = { Unique: "r-unique", Rare: "r-rare", Magic: "r-magic" };

/** The equipped item as the game shows it, on hover. */
function ItemTooltip({ t }: { t: NonNullable<NonNullable<ViewState["doll"]>[number]["tooltip"]> }) {
  const groups = ["enchant", "rune", "implicit", "explicit", "crafted"].map((k) => t.lines.filter((l) => l.kind === k)).filter((g) => g.length);
  const other = t.lines.filter((l) => !["enchant", "rune", "implicit", "explicit", "crafted"].includes(l.kind));
  return (
    <span className="tip" role="tooltip">
      <span className={`tip-name ${RARITY_CLASS[t.rarity] ?? ""}`}>{t.name}</span>
      {[...groups, ...(other.length ? [other] : [])].map((g, i) => (
        <span key={i} className="tip-group">
          {g.map((l, j) => (
            <span key={j} className={`tip-line k-${l.kind}`}>
              {l.text}
            </span>
          ))}
        </span>
      ))}
      {!t.lines.length && <span className="tip-line muted">No mods</span>}
    </span>
  );
}

function GearCheckBar({ s }: { s: ViewState }) {
  const gc = s.gearCheck;
  const key = s.settings.gearHotkey.replace("CommandOrControl", "Ctrl");
  return (
    <div className="gearcheck">
      {gc.active ? (
        <span className="gc-on">
          Gear check on: hover each equipped item in game and press Ctrl+C{gc.captured.length ? ` (${gc.captured.length} so far)` : ""}.
        </span>
      ) : (
        <span className="muted">
          Changed gear? {key} in game, then Ctrl+C each equipped item.
          {gc.equipped.length > 0 && ` ${gc.equipped.length} slot${gc.equipped.length === 1 ? "" : "s"} from Ctrl+C.`}
        </span>
      )}
      <span className="row">
        <button onClick={() => send({ type: "gear:toggle" })}>{gc.active ? "Finish gear check" : "Start gear check"}</button>
        {!gc.active && gc.equipped.length > 0 && (
          <button className="ghost" title="Go back to the items from Path of Building" onClick={() => send({ type: "gear:clear" })}>
            Undo
          </button>
        )}
      </span>
    </div>
  );
}

/** Activities and gear upgrades in one list, most urgent first, each with how to do it. */
function Todo({ s, pickSlot }: { s: ViewState; pickSlot: (slot: string) => void }) {
  const items = [...(s.ranking?.activities ?? []), ...(s.ranking?.gear ?? [])].sort((a, b) => a.tier - b.tier || b.score - a.score).slice(0, 6);
  return (
    <section className="card todo">
      <h2>Before the next stage, do</h2>
      <div className="todo-list">
        {items.map((a, i) => {
          const [tag, tone] = TIER_TAG[a.tier];
          return (
            <div key={i} className={`todo-card t-${tone}`}>
              <div className={`tag ${tone}`}>
                {i + 1} · {tag}
              </div>
              <div className="todo-title">{a.title}</div>
              {a.how && <div className="todo-how">{a.how}</div>}
              {a.checklist && (
                <ul className="todo-check">
                  {a.checklist.map((l) => (
                    <li key={l}>
                      <label>
                        <input type="checkbox" onChange={() => send({ type: "bonus:toggle", label: l })} /> {l}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {(a.slot || a.url) && (
                <div className="row">
                  {a.slot && (
                    <a onClick={() => pickSlot(a.slot!)}>Show {a.slot}</a>
                  )}
                  {a.url && <a onClick={() => send({ type: "open:url", url: a.url! })}>Trade search ↗</a>}
                </div>
              )}
            </div>
          );
        })}
        {!items.length && <div className="muted">Nothing left to do for this stage.</div>}
      </div>
    </section>
  );
}

const POB_RELEASES = "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/releases";

/** First-run checklist; each step ticks itself off from the app state. */
function GettingStarted({ s, goGuide, canHide }: { s: ViewState; goGuide: () => void; canHide: boolean }) {
  const k = (x: string) => x.replace("CommandOrControl", "Ctrl");
  const steps: { done: boolean; title: string; body: React.ReactNode }[] = [
    {
      done: s.guide.stages.length > 0,
      title: "Import your guide",
      body: (
        <>
          In Maxroll's build planner, export each stage as a <code>.build</code> file and drop them all on this window (or use the <a onClick={goGuide}>Guide</a> page).
        </>
      ),
    },
    {
      done: s.pob.builds.length > 0,
      title: "Save your character in Path of Building (PoE2)",
      body: (
        <>
          <a onClick={() => send({ type: "open:url", url: POB_RELEASES })}>Install Path of Building PoE2 ↗</a>. Import/Export → enter your account as <code>Name#1234</code> →
          pick your character → import tree and items. In the top bar, switch the level from Auto to your level. Set Configuration → Elemental Resistance penalty to
          your act. Save with Ctrl+S.
        </>
      ),
    },
    {
      done: !!s.settings.pobBuildFile && !s.pob.error && !s.pob.warning,
      title: "Let Augury follow that build",
      body: <PobPicker s={s} />,
    },
    {
      done: !!s.character,
      title: "Character loaded",
      body: s.character ? (
        <>{s.character.summary}</>
      ) : (
        <>
          Appears after step 3. Or in PoB: Generate → Copy, then <a onClick={() => send({ type: "clipboard:paste" })}>paste the code here</a>.
        </>
      ),
    },
    {
      done: s.log.found,
      title: "Client.txt found (live level and zones)",
      body: s.log.found ? <>{s.log.path}</> : <>Set the path in Settings: your PoE2 install folder → logs → Client.txt.</>,
    },
    {
      done: false,
      title: "In game",
      body: (
        <>
          {k(s.settings.cardHotkey)} opens the overlay card, {k(s.settings.gearHotkey)} starts a gear check, {k(s.settings.hotkey)} hides the overlay. After a
          re-import in PoB, Ctrl+S is enough: Augury updates by itself.
        </>
      ),
    },
  ];
  return (
    <section className="onboard">
      <div className="onboard-head">
        <h2>Getting started</h2>
        <span className="row">
          {!canHide && <button onClick={() => send({ type: "demo:load" })}>Load demo data</button>}
          <button className="ghost" onClick={() => send({ type: "onboarding:dismiss" })}>
            Hide
          </button>
        </span>
      </div>
      <ol className="steps">
        {steps.map((st, i) => (
          <li key={i} className={st.done ? "done" : ""}>
            <span className="step-mark">{st.done ? "✓" : i + 1}</span>
            <span className="step-body">
              <b>{st.title}</b>
              <span className="muted">{st.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Choose the saved PoB build to follow: from PoB's Builds folder, or any file. */
function PobPicker({ s }: { s: ViewState }) {
  const cur = s.settings.pobBuildFile;
  const inList = s.pob.builds.includes(cur);
  return (
    <span className="pob-picker">
      <span className="row">
        <select value={inList ? cur : cur ? "__other" : ""} onChange={(e) => e.target.value !== "__other" && send({ type: "settings:update", settings: { pobBuildFile: e.target.value } })}>
          <option value="">Off (copy codes by hand)</option>
          {s.pob.builds.map((b) => (
            <option key={b} value={b}>
              {b.replace(/\.xml$/i, "")}
            </option>
          ))}
          {cur && !inList && <option value="__other">{cur}</option>}
        </select>
        <button onClick={() => send({ type: "pob:browse" })}>Browse…</button>
      </span>
      {s.pob.error ? (
        <span className="warn">{s.pob.error}</span>
      ) : cur && s.pob.warning ? (
        <span className="warn">{s.pob.warning}</span>
      ) : cur && s.pob.lastRead ? (
        <span className="ok">Following it: read {new Date(s.pob.lastRead).toLocaleTimeString()}. Save in PoB (Ctrl+S) to update.</span>
      ) : !s.pob.builds.length ? (
        <span className="muted"> No saved builds found{s.pob.folder ? ` in ${s.pob.folder}` : ""}.</span>
      ) : null}
    </span>
  );
}

function StagePath({ s }: { s: ViewState }) {
  const stages = s.guide.stages;
  const cur = stages.findIndex((st) => st.id === s.stage?.id);
  const lvl = s.character ? (s.character.liveLevel ?? s.character.codeLevel) : undefined;
  const pinned = !!s.settings.stageOverride;
  return (
    <div className="path">
      {stages.map((st, i) => {
        const done = i < cur;
        const here = i === cur;
        const until = st.source === "maxroll" ? stages[i + 1]?.level : st.level;
        const sub = here && lvl !== undefined ? `You: Lv ${lvl}${until && until > lvl ? ` of ${until}` : ""}` : done ? `Lv ${st.level} · done` : `Lv ${st.level}`;
        return (
          <div key={st.id} className="path-step">
            <button
              className={`dot${done ? " done" : here ? " here" : ""}`}
              title={here ? "Current stage" : "Use this stage"}
              onClick={() => !here && send({ type: "settings:update", settings: { stageOverride: st.id } })}
            >
              {done ? "✓" : i + 1}
            </button>
            <div className="path-label">{st.label}</div>
            <div className="path-sub">
              {sub}
              {here && pinned && (
                <>
                  {" · "}
                  <a onClick={() => send({ type: "settings:update", settings: { stageOverride: null } })}>auto</a>
                </>
              )}
            </div>
            {i < stages.length - 1 && <div className={`path-line${done ? " done" : ""}`} />}
          </div>
        );
      })}
    </div>
  );
}

function SlotDetail({ d, onCraft }: { d: NonNullable<ViewState["doll"]>[number]; onCraft: () => void }) {
  return (
    <section className="card detail">
      <div className="detail-head">
        <span className="detail-name">{SLOT_NAME[d.slot] ?? d.slot}</span>
        <span className={`detail-state st-${d.state}`}>{STATE_TEXT[d.state]}</span>
      </div>
      <div className="muted">
        {d.item}
        {d.target ? ` · guide: ${d.target}` : " · no guide target for this slot"}
      </div>
      <div className="detail-body">
        {d.bars.map((b, i) => (
          <div key={i} className="bar">
            <div className="bar-head">
              <span>{b.label}</span>
              <span className="muted">{b.vals}</span>
            </div>
            <div className="bar-track">
              <div className={`bar-fill st-${d.state}`} style={{ width: `${Math.max(2, b.pct)}%` }} />
            </div>
          </div>
        ))}
        {d.checks.length > 0 && (
          <ul className="checks">
            {d.checks.map((c, i) => (
              <li key={i} className={`${c.met ? "met" : "miss"}${c.optional ? " opt" : ""}`}>
                <span className="mark">{c.met ? "✓" : c.optional ? "·" : "✗"}</span>
                {c.text}
                {c.optional && <span className="muted"> (optional)</span>}
              </li>
            ))}
          </ul>
        )}
        {d.notes && <div className="notes">{d.notes}</div>}
        {d.state === "ok" && !d.bars.length && !d.checks.length && <div className="muted">Matches the guide target for this stage.</div>}
      </div>
      {(d.buy || d.craft) && (
        <div className="row">
          {d.buy && (
            <button className="primary big" onClick={() => send({ type: "open:url", url: d.buy!.url })}>
              {d.buy.label} ↗
            </button>
          )}
          {d.craft && !d.craftSteps?.length && <span className="muted">{d.craft}</span>}
        </div>
      )}
      {!!d.craftSteps?.length && <CraftSteps title={`Or craft your ${d.item.split(", ").at(-1)}`} steps={d.craftSteps} open={onCraft} />}
    </section>
  );
}

/** Crafting assistant: the next currency steps, first one highlighted. */
function CraftSteps({ title, steps, open }: { title: string; steps: string[]; open?: () => void }) {
  return (
    <div className="craft">
      <span className="craft-title">
        {title}
        {open && (
          <button className="link-btn" onClick={open}>
            Open in Crafting →
          </button>
        )}
      </span>
      <ol>
        {steps.map((t, i) => {
          const [orb, ...rest] = t.split(": ");
          return (
            <li key={i}>
              {rest.length ? (
                <>
                  <b>{orb}</b>: {rest.join(": ")}
                </>
              ) : (
                t
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Inventory({ verdicts, picked, pick, goCraft }: { verdicts: V[]; picked: number; pick: (i: number) => void; goCraft: () => void }) {
  const v = verdicts[picked];
  const [kind, tone] = v ? KIND[v.verdict] : ["", ""];
  return (
    <div className="inventory">
      <div className="inv-left">
        <h2>From your inventory</h2>
        <div className="muted small-text">Ctrl+C an item in game.</div>
        <div className="chips">
          {verdicts.map((x, i) => (
            <button key={x.at} className={`chip${i === picked ? " on" : ""}`} aria-pressed={i === picked} onClick={() => pick(i)} title={x.itemName}>
              <i className={`sw ${KIND[x.verdict][1]}`} /> {x.itemName}
            </button>
          ))}
        </div>
      </div>
      {v ? (
        <div className={`verdict-card ${tone}`}>
          <span className={`kind ${tone}`}>{kind}</span>
          <div className="verdict-body">
            <div className="verdict-title">
              {v.itemName}
              {v.verdict === "Equip" && v.slot ? ` → ${v.slot}` : ""}
            </div>
            {v.verdict !== "Equip" && <div className="muted small-text">{v.headline}</div>}
            {v.reasons.map((r, i) => (
              <div key={i} className={r.startsWith("+") ? "plus" : r.startsWith("-") ? "minus" : ""}>
                {r.replace(/^- /, "− ")}
              </div>
            ))}
            {!!v.craft?.length && <CraftSteps title="Craft it next" steps={v.craft} open={goCraft} />}
          </div>
          <div className="verdict-side">
            <button className="ghost" title="Clear" onClick={() => send({ type: "verdict:dismiss" })}>
              ✕
            </button>
            <span className="muted small-text">{v.slot ? `Compared with your ${v.slot}` : "No gear slot"}</span>
          </div>
        </div>
      ) : (
        <div className="verdict-card empty-card muted">Copy an item in game with Ctrl+C: its verdict (equip, sell, craft, salvage, disenchant or vendor) shows here.</div>
      )}
    </div>
  );
}

function priceLabel(s: ViewState): string {
  const p = s.prices;
  if (p.status === "offline") return "offline mode";
  if (p.status === "none") return "none yet";
  const age = p.fetchedAt ? Math.round((Date.now() - p.fetchedAt) / 60000) : undefined;
  return `${p.count} from poe.ninja${age !== undefined ? `, ${age} min old` : ""}${p.status === "stale" ? " (stale)" : ""}`;
}

function GuideTab({ s }: { s: ViewState }) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  return (
    <>
      <section className="panel">
        <h2>Import a Maxroll guide</h2>
        <div className="muted">Export each stage from Maxroll's build planner as a .build file, then choose or drop them all at once. Files from the same guide update its stages.</div>
        <label className="button primary">
          Choose .build files
          <input type="file" accept=".build,.json" multiple hidden onChange={(e) => void importBuildFiles(e.target.files).then(() => (e.target.value = ""))} />
        </label>
      </section>
      <section className="panel">
        <h2>Guide</h2>
        <label className="field">
          Name
          <input key={s.guide.name} defaultValue={s.guide.name} onBlur={(e) => send({ type: "guide:rename", name: e.target.value })} />
        </label>
        {s.guide.stages.length === 0 && <div className="muted">No stages yet. Import .build files above, or copy or paste a PoB code for each guide stage.</div>}
        {s.guide.stages.map((st) => (
          <div key={st.id} className={`stage ${s.stage?.id === st.id ? "current" : ""}`}>
            <div className="row">
              <input className="grow" defaultValue={st.label} onBlur={(e) => send({ type: "stage:update", id: st.id, label: e.target.value })} />
              <label className="small">
                lvl
                <input type="number" className="num" defaultValue={st.level} onBlur={(e) => send({ type: "stage:update", id: st.id, level: Number(e.target.value) })} />
              </label>
              <button className="ghost" title="Remove stage" onClick={() => send({ type: "stage:remove", id: st.id })}>
                ✕
              </button>
            </div>
            <div className="row">
              <span className="muted grow">{st.summary}</span>
              <input
                className="grow"
                placeholder="Content (e.g. tier 5 maps)"
                defaultValue={st.content ?? ""}
                onBlur={(e) => send({ type: "stage:update", id: st.id, content: e.target.value })}
              />
            </div>
          </div>
        ))}
        {s.guide.stages.length > 0 && (
          <button className="ghost danger" onClick={() => send({ type: "guide:clear" })}>
            Clear guide
          </button>
        )}
      </section>
      <section className="panel">
        <h2>Paste a PoB code</h2>
        <div className="row">
          <button onClick={() => send({ type: "clipboard:paste" })}>Paste from clipboard</button>
          <span className="muted">Reads the clipboard once. Codes you copy with Ctrl+C are picked up too.</span>
        </div>
        <textarea rows={3} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Path of Building build code" />
        <div className="row">
          <button
            className="primary"
            onClick={() => {
              void send({ type: "pob:use", as: "character", code });
              setCode("");
            }}
            disabled={!code.trim()}
          >
            Use as character
          </button>
          <input placeholder="Stage label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button
            onClick={() => {
              void send({ type: "pob:use", as: "stage", code, label });
              setCode("");
              setLabel("");
            }}
            disabled={!code.trim()}
          >
            Add as stage
          </button>
        </div>
        {s.character && (
          <div className="row">
            <span className="muted grow">Character: {s.character.summary}</span>
            <button className="ghost danger" onClick={() => send({ type: "character:clear" })}>
              Remove character
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function SettingsTab({ s }: { s: ViewState }) {
  const st = s.settings;
  const set = (settings: Partial<Settings>) => send({ type: "settings:update", settings });
  const th = (k: keyof Settings["thresholds"], v: string) => {
    const n = v.trim() === "" ? null : Number(v);
    if (n !== null && !Number.isFinite(n)) return;
    void send({ type: "settings:update", settings: { thresholds: { ...st.thresholds, [k]: k === "lifeEsGapFraction" && n !== null ? n / 100 : n } as Settings["thresholds"] } });
  };
  return (
    <>
      <section className="panel">
        <h2>General</h2>
        <label className="field">
          League
          <input list="leagues" defaultValue={st.league} onBlur={(e) => set({ league: e.target.value.trim() || st.league })} />
          <datalist id="leagues">
            {s.knownLeagues.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </label>
        <label className="field">
          Client.txt path (empty = auto-detect)
          <div className="row">
            <input className="grow" defaultValue={st.clientTxtPath} key={st.clientTxtPath} onBlur={(e) => set({ clientTxtPath: e.target.value })} />
            <button onClick={() => send({ type: "logpath:browse" })}>Browse…</button>
          </div>
          <span className={s.log.found ? "ok" : "warn"}>{s.log.found ? `Found: ${s.log.path}` : "Not found. Set the path to your PoE2 logs\\Client.txt."}</span>
        </label>
        <div className="field">
          Path of Building build to follow (your character)
          <PobPicker s={s} />
        </div>
        <label className="field">
          Overlay show/hide shortcut
          <input defaultValue={st.hotkey} onBlur={(e) => set({ hotkey: e.target.value.trim() || st.hotkey })} />
        </label>
        <label className="field">
          Overlay card open/close shortcut (works in game)
          <input defaultValue={st.cardHotkey} onBlur={(e) => set({ cardHotkey: e.target.value.trim() })} />
        </label>
        <label className="field">
          Gear check start/finish shortcut (works in game)
          <input defaultValue={st.gearHotkey} onBlur={(e) => set({ gearHotkey: e.target.value.trim() })} />
        </label>
        <label className="field">
          Inventory frames show/hide shortcut (works in game)
          <input defaultValue={st.framesHotkey} onBlur={(e) => set({ framesHotkey: e.target.value.trim() })} />
          {s.hotkeyError && <span className="warn">{s.hotkeyError}</span>}
        </label>

        <label className="check">
          <input type="checkbox" checked={st.alwaysOnTop} onChange={(e) => set({ alwaysOnTop: e.target.checked })} /> Always on top
        </label>
        <label className="check">
          <input type="checkbox" checked={st.clipboardWatch} onChange={(e) => set({ clipboardWatch: e.target.checked })} /> When I press Ctrl+C, read the
          clipboard once (item text and PoB codes; anything else is ignored)
        </label>
        <label className="check">
          <input type="checkbox" checked={st.offline} onChange={(e) => set({ offline: e.target.checked })} /> Offline mode (no poe.ninja requests)
        </label>
        <button onClick={() => send({ type: "prices:refresh" })}>Refresh prices now</button>
        <span className="muted"> {priceLabel(s)}</span>
      </section>
      <section className="panel">
        <h2>In-game overlay</h2>
        <div className="muted">
          A small panel over the game with your next step, your best upgrade and the last copied item. Move it by its ⋮⋮ grip and size it by its corner
          handle; the spot and size are remembered per monitor. Clicks pass through it to the game except on the grip, the handle and its buttons. Use windowed
          fullscreen in game.
        </div>
        <label className="check">
          <input type="checkbox" checked={st.overlay.enabled} onChange={(e) => set({ overlay: { ...st.overlay, enabled: e.target.checked } })} /> Show the overlay (
          {st.hotkey.replace("CommandOrControl", "Ctrl")})
        </label>
        <label className="check">
          <input type="checkbox" checked={st.overlay.card} onChange={(e) => set({ overlay: { ...st.overlay, card: e.target.checked } })} /> Expanded: do next, upgrade and last item
          (or click the overlay text, or {st.cardHotkey.replace("CommandOrControl", "Ctrl")} in game)
        </label>
        <label className="field">
          Your passive tree key in game (the open overlay switches to the passive map when you press it, and back with it or Esc)
          <input defaultValue={st.treeKey} maxLength={3} onBlur={(e) => set({ treeKey: e.target.value })} />
        </label>
        <label className="field inline">
          <span className="grow">Overlay size: {st.overlay.scale}%</span>
          <input
            type="range"
            min={75}
            max={200}
            step={5}
            defaultValue={st.overlay.scale}
            onChange={(e) => set({ overlay: { ...st.overlay, scale: Number(e.target.value) } })}
          />
        </label>
        <label className="field inline">
          <span className="grow">Overlay background: {st.overlay.opacity === 100 ? "solid" : `${st.overlay.opacity}% (see-through)`}</span>
          <input
            type="range"
            min={30}
            max={100}
            step={5}
            defaultValue={st.overlay.opacity}
            onChange={(e) => set({ overlay: { ...st.overlay, opacity: Number(e.target.value) } })}
          />
        </label>
        <h3>Inventory frames</h3>
        <label className="check">
          <input type="checkbox" checked={st.framesEnabled} onChange={(e) => set({ framesEnabled: e.target.checked })} /> Inventory frames
          (experimental: frames are often misplaced when the inventory is nearly full)
        </label>
        {st.framesEnabled && (
          <>
        <p className="muted">
          Items you Ctrl+C in your inventory get a coloured frame (green equip, yellow sell, blue craft, grey salvage, disenchant or vendor). They show while your inventory is open ({st.inventoryKey} opens and closes it, Esc closes it) and {st.framesHotkey.replace("CommandOrControl", "Ctrl")} shows or hides them by hand.
          Frames follow the items you move with the mouse while the inventory is open (Augury only listens to your clicks).
          Frames clear when you enter a new area.
          {s.frames.calibrating
            ? ` Now: open your inventory, point at the ${s.frames.calibrating === 1 ? "top-left" : "bottom-right"} corner of the grid and press ${st.framesHotkey.replace("CommandOrControl", "Ctrl")}.`
            : s.frames.grid
              ? ` Inventory marked; ${s.frames.items.length} framed.`
              : " First mark your inventory once."}
        </p>
        <label className="field">
          Your inventory key in game (a letter, digit or F1-F12; the frames open and close with it)
          <input defaultValue={st.inventoryKey} maxLength={3} onBlur={(e) => set({ inventoryKey: e.target.value })} />
        </label>
        <div className="row">
          <button onClick={() => send({ type: "frames:calibrate" })}>{s.frames.grid ? "Mark inventory again" : "Mark inventory"}</button>
          {s.frames.items.length > 0 && <button onClick={() => send({ type: "frames:clear" })}>Clear frames</button>}
        </div>
        <label className="check">
          <input type="checkbox" checked={st.readInventory} onChange={(e) => set({ readInventory: e.target.checked })} /> When I open my inventory
          ({st.inventoryKey}) or press {st.framesHotkey.replace("CommandOrControl", "Ctrl")}, take one picture of the inventory grid to see which cells
          hold items. It stays in memory and is never saved. Items not checked yet get a small grey mark.
        </label>
          </>
        )}
        <div className="row">
          <button onClick={() => send({ type: "overlay:reset" })}>Reset position and size</button>
          {st.onboardingDone && <button onClick={() => set({ onboardingDone: false })}>Show the getting-started checklist</button>}
        </div>
      </section>
      <section className="panel">
        <h2>Thresholds</h2>
        <Num label="Resistance cap (%)" value={st.thresholds.resCap} onChange={(v) => th("resCap", v)} />
        <Num label="Life/ES gap that counts as survival (%)" value={Math.round(st.thresholds.lifeEsGapFraction * 100)} onChange={(v) => th("lifeEsGapFraction", v)} />
        <Num label="Gem level gap" value={st.thresholds.gemLevelGap} onChange={(v) => th("gemLevelGap", v)} />
        <Num label="Exalted orbs on hand (empty = unknown)" value={st.thresholds.currencyOnHandEx} onChange={(v) => th("currencyOnHandEx", v)} />
        <Num label="Rough rare upgrade cost in ex (empty = skip)" value={st.thresholds.rareUpgradeEstimateEx} onChange={(v) => th("rareUpgradeEstimateEx", v)} />
        <Num label="Sell items worth at least (ex)" value={st.thresholds.sellMinEx} onChange={(v) => th("sellMinEx", v)} />
        <Num label="Craft base minimum item level" value={st.thresholds.craftBaseMinItemLevel} onChange={(v) => th("craftBaseMinItemLevel", v)} />
      </section>
      <section className="panel about">
        <h2>About</h2>
        <p className="about-head">
          <img src={logoUrl} alt="Exile's Augury logo" width={48} height={48} />
          <span>Exile's Augury {s.version}</span>
        </p>
        <p>
          Read-only: it reads Client.txt, your saved Path of Building build, and the clipboard once each time you press Ctrl+C. No game memory, no automated input,
          no GGG API. The one file it writes in the game's folder is ExilesAugury.filter, and only when you turn on the loot filter.
        </p>
        <p>Not affiliated with or endorsed by Grinding Gear Games. Path of Exile is a trademark of Grinding Gear Games.</p>
        <p>
          Uses data from Path of Building Community (PoE2, MIT), trade stat ids from Exiled Exchange 2 (MIT), NeverSink's loot filter (MIT) and prices from poe.ninja. See THIRD_PARTY_NOTICES.md in
          the install folder.
        </p>
      </section>
    </>
  );
}

const FILTER_RULES: [keyof LootFilterRules, string][] = [
  ["guideBases", "Your guide's bases"],
  ["craftBases", "Armour bases with your defence type, to craft on"],
  ["weapons", "Weapons your main skill can use"],
  ["jewels", "Jewels in your colour"],
  ["uniques", "Bases of your guide's uniques (filters can't tell uniques apart by name)"],
  ["flasks", "Your guide's flasks and charms"],
  ["gems", "Uncut skill gems at your main skill's gem level or higher"],
  ["runes", "Runes that suit your guide's gear"],
];

// NeverSink's strictness levels (the renderer takes only types from core, so the names live here too).
const STRICTNESS_NAME: Record<Strictness, string> = { regular: "Regular", semistrict: "Semi-Strict", strict: "Strict", verystrict: "Very Strict" };

// The game's own label look when no filter block sets one: text colour by rarity or kind, a dark see-through background.
const DROP_COLOUR: Record<string, string> = { Normal: "#c8c8c8", Magic: "#8888ff", Rare: "#ffff77", Unique: "#af6025", Gem: "#1ba29b", Currency: "#aa9e82" };
const DEFAULT_BG = "rgba(0, 0, 0, 0.75)";
// Minimap icon and light beam colour names, as the game draws them.
const GAME_COLOUR: Record<string, string> = {
  Red: "#ff4a3d", Green: "#5bd85b", Blue: "#4f7cff", Brown: "#b0753a", White: "#f2f2f2", Yellow: "#ffe14a",
  Cyan: "#3fe3e3", Grey: "#a0a0a0", Orange: "#ff9b2f", Pink: "#ff70c8", Purple: "#a868ff",
};
const ICON_SHAPE: Record<string, string> = {
  Circle: "M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2z",
  Diamond: "M8 1l7 7-7 7-7-7z",
  Hexagon: "M8 1l6 3.5v7L8 15l-6-3.5v-7z",
  Square: "M2 2h12v12H2z",
  Star: "M8 1l2.1 4.5 4.9.6-3.6 3.4.9 4.9L8 12l-4.3 2.4.9-4.9L1 6.1l4.9-.6z",
  Triangle: "M8 1.5L15 14H1z",
  Cross: "M6 1h4v5h5v4h-5v5H6v-5H1V6h5z",
  Moon: "M10 1.5a6.5 6.5 0 1 0 4.5 11A5.5 5.5 0 0 1 10 1.5z",
  Raindrop: "M8 1C8 1 3 7 3 10a5 5 0 0 0 10 0C13 7 8 1 8 1z",
  Kite: "M8 1l5 5-5 9-5-9z",
  Pentagon: "M8 1l7 5-2.7 8.5H3.7L1 6z",
  UpsideDownHouse: "M2 2h12v7l-6 6-6-6z",
};
const rgba = (c?: readonly number[]) => c && `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${((c[3] ?? 255) / 255).toFixed(2)})`;
// The game's font sizes run 18-45 (32 is its default); scaled so 32 reads like a label at 1080p.
const labelPx = (size: number) => `${(size * 0.45).toFixed(1)}px`;
const LEVER_HINT: Record<string, string> = { early: "area 12", late: "area 52", maps: "tier 5 map", lateMaps: "tier 15 map" };
type Drop = ViewState["lootFilter"]["preview"][number]["drops"][number];

/** NeverSink tags blocks "$type->currency->leveling $tier->magic": shown as "currency › leveling, tier magic". */
function blockName(d: Pick<Drop, "by" | "block">): string {
  if (d.by === "you") return d.block.startsWith("You hid") ? "you hid it" : "your look";
  if (d.by === "augury") return d.block.replace(/^Exile's Augury: /, "").replace(/, [^,]*\(area [^)]*\)$/, "");
  const type = /\$type->(\S+)/.exec(d.block)?.[1];
  const tier = /\$tier->(\S+)/.exec(d.block)?.[1];
  return type ? `${type.replace(/->/g, " › ")}${tier ? `, tier ${tier}` : ""}` : d.block || "untitled block";
}

function MinimapIcon({ icon }: { icon: NonNullable<Drop["style"]["icon"]> }) {
  const px = [16, 13, 10][icon.size] ?? 10;
  return (
    <svg className="drop-icon" width={px} height={px} viewBox="0 0 16 16" aria-label={`Minimap: ${icon.colour} ${icon.shape}`}>
      <path d={ICON_SHAPE[icon.shape] ?? ICON_SHAPE.Circle} fill={GAME_COLOUR[icon.colour] ?? "#ccc"} stroke="#000" strokeWidth="1" />
    </svg>
  );
}

/** A number in [0, 1) from a name: drops lie in the same place every time. */
const hash01 = (s: string, salt: number) => {
  let h = (salt * 2654435761) >>> 0;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 2246822519) >>> 0;
  return (((h ^ (h >>> 15)) >>> 0) % 10007) / 10007;
};

type Spot = { x: number; y: number; lx: number; ly: number };

/** Where the labels go: each drop lies on a spot of the ground and its label sits above it. A label that would cover
 *  another moves up or down, a little sideways if it must, the way the game stacks them. Nearest drops are placed first. */
function layoutDrops(drops: Drop[], size: (name: string) => { w: number; h: number }, W: number, H: number): Record<string, Spot> {
  const out: Record<string, Spot> = {};
  const placed = [{ l: W - 146, t: 0, r: W, b: 110 }]; // the minimap
  const spots = drops.map((d) => ({ d, x: (0.06 + 0.88 * hash01(d.name, 1)) * W, y: (0.48 + 0.44 * hash01(d.name, 2)) * H }));
  spots.sort((a, b) => b.y - a.y);
  for (const { d, x, y } of spots) {
    const { w, h } = size(d.name);
    const free = (l: number, t: number) =>
      l >= 4 && t >= 4 && l + w <= W - 4 && t + h <= H - 4 && !placed.some((p) => l < p.r + 4 && l + w + 4 > p.l && t < p.b + 2 && t + h + 2 > p.t);
    const l0 = Math.min(Math.max(x - w / 2, 4), W - w - 4);
    const t0 = y - h - 4;
    let at: [number, number] = [l0, t0];
    search: for (let k = 0; k < 30; k++) {
      for (const dy of k ? [-k, k] : [0]) {
        for (const dx of [0, -0.5, 0.5]) {
          const c: [number, number] = [l0 + dx * w, t0 + (dy * (h + 3)) / 2];
          if (free(...c)) {
            at = c;
            break search;
          }
        }
      }
    }
    placed.push({ l: at[0], t: at[1], r: at[0] + w, b: at[1] + h });
    out[d.name] = { x, y, lx: at[0], ly: at[1] };
  }
  return out;
}

/** The ground with the drops as the game would show them: labels, light beams from where each item lies (a temporary beam
 *  fades after the drop), sound marks, and the minimap icons on a small minimap. Changing the point or the filter drops
 *  everything again. */
function DropScene({ drops, focus, select, small }: { drops: Drop[]; focus?: Drop; select: (name?: string) => void; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [dim, setDim] = useState({ w: 0, h: 0 });
  const replay = JSON.stringify(drops.map((d) => [d.name, d.shown, d.style]));
  const gen = hash01(replay, 3); // a new key drops everything again
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDim({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!dim.w) return;
    setSpots(layoutDrops(drops, (n) => ({ w: labels.current.get(n)?.offsetWidth ?? 80, h: labels.current.get(n)?.offsetHeight ?? 20 }), dim.w, dim.h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay, dim.w, dim.h]);
  return (
    <div className={small ? "ground small" : "ground"} ref={box} onMouseLeave={() => select(undefined)}>
      {drops.map((d) => {
        const p = spots[d.name];
        const st = d.style;
        const border = st.border && st.border[3] > 0 ? rgba(st.border) : undefined;
        return (
          <Fragment key={`${d.name}|${gen}`}>
            {p && st.beam && d.shown && (
              <span
                className={st.beam.temp ? "beam temp" : "beam"}
                style={{ left: p.x, height: p.y, "--beam": GAME_COLOUR[st.beam.colour] ?? "#fff" } as CSSProperties}
              />
            )}
            {p && <span className="spot" style={{ left: p.x, top: p.y }} />}
            <span
              ref={(el) => void (el ? labels.current.set(d.name, el) : labels.current.delete(d.name))}
              className={`drop${d.shown ? "" : " hidden"}${d === focus ? " on" : ""}`}
              style={p ? { left: p.lx, top: p.ly } : { visibility: "hidden" }}
            >
              <button
                className="drop-label"
                onMouseEnter={() => select(d.name)}
                onFocus={() => select(d.name)}
                onClick={() => select(d.name)}
                style={{
                  fontSize: labelPx(d.shown ? st.fontSize : 18),
                  color: rgba(st.text) ?? DROP_COLOUR[d.kind],
                  background: rgba(st.background) ?? DEFAULT_BG,
                  borderColor: border ?? "transparent",
                }}
              >
                {d.name}
              </button>
              {st.sound && d.shown && (
                <svg className="drop-sound" width="12" height="12" viewBox="0 0 16 16" aria-label={`Sound ${st.sound.id}`}>
                  <path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor" />
                  <path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6 6 0 0 1 0 9" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              )}
            </span>
          </Fragment>
        );
      })}
      <div className="minimap" aria-label="Minimap">
        {dim.w > 0 &&
          drops.map((d) => {
            const p = spots[d.name];
            return p && d.shown && d.style.icon ? (
              // the ground's drop area (6-94% wide, 48-92% high) fills the minimap below its caption
              <span key={d.name} style={{ left: `${8 + ((p.x / dim.w - 0.06) / 0.88) * 84}%`, top: `${26 + ((p.y / dim.h - 0.48) / 0.44) * 64}%` }}>
                <MinimapIcon icon={d.style.icon} />
              </span>
            ) : null;
          })}
      </div>
    </div>
  );
}

/** Why a drop looks the way it does, in one line. */
function dropWhy(d: Drop, craftMin: number): string {
  const what = `${d.name}${d.itemLevel ? `, item level ${d.itemLevel}` : ""}`;
  if (d.by === "you") return `${what}: ${d.shown ? "your own look" : "you hid it"} (line ${d.line}). Change it under Item looks below.`;
  if (d.by === "augury")
    return `${what}: Augury's rule "${blockName(d)}" (line ${d.line})${d.rule && ["gems", "runes", "uniques"].includes(d.rule) && (d.style.sound || d.style.beam) ? ", with the base filter's beam and sound for it" : ""}`;
  const base = d.by === "none" ? "no block matches, so the game's default look" : `${d.shown ? "" : "hidden by "}the base filter's "${blockName(d)}" (line ${d.line})`;
  if (!d.rule) return `${what}: ${base}`;
  const why =
    (d.rule === "craftBases" || d.rule === "weapons") && (d.itemLevel ?? 0) < craftMin
      ? ` Augury flags these from item level ${craftMin} in maps (Settings > Thresholds), so the base filter decides.`
      : " Augury's rule doesn't reach it.";
  return `${what}: ${base}.${why}`;
}

function LootFilterTab({ s }: { s: ViewState }) {
  const stops = s.lootFilter.preview;
  const level = s.character?.liveLevel ?? s.character?.codeLevel ?? 1;
  const [pick, setPick] = useState<number | undefined>(() => {
    const i = stops.findIndex((st) => st.id === new URLSearchParams(location.search).get("stop"));
    return i >= 0 ? i : undefined;
  });
  const [showHidden, setShowHidden] = useState(false);
  const [sel, setSel] = useState<string>();
  const at = Math.min(pick ?? (level < 30 ? 0 : level < 65 ? 1 : level < 75 ? 2 : 3), stops.length - 1);
  const stop = stops[at];
  const drops = stop?.drops ?? [];
  const shown = drops.filter((d) => d.shown);
  const hidden = drops.filter((d) => !d.shown);
  const focus = drops.find((d) => d.name === sel) ?? drops.find((d) => d.by === "augury") ?? drops[0];
  const craftMin = s.settings.thresholds.craftBaseMinItemLevel;
  return (
    <>
      <section className="panel">
        <h2>How drops look</h2>
        {!s.settings.lootFilter.enabled && (
          <p className="muted">The loot filter is off, so the game uses your own filter. This is what ExilesAugury.filter would show.</p>
        )}
        {!stop ? (
          <p className="muted">Load a guide to see what the filter highlights.</p>
        ) : (
          <>
            <div className="lever">
              <input
                type="range"
                min={0}
                max={stops.length - 1}
                step={1}
                value={at}
                onChange={(e) => setPick(Number(e.target.value))}
                aria-label="Point in the game"
                aria-valuetext={`${stop.label}, ${LEVER_HINT[stop.id]}`}
              />
              <div className="lever-stops">
                {stops.map((st, i) => (
                  <button key={st.id} className={i === at ? "on" : undefined} onClick={() => setPick(i)}>
                    {st.label}
                    <span>{LEVER_HINT[st.id]}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="muted lever-sum">
              {shown.length} of {drops.length} drops show, {drops.filter((d) => d.by === "augury").length} of them styled by Augury
              {stop.stage ? `, with the rules of your guide's ${stop.stage}` : ""}.
            </p>
            <DropScene drops={showHidden ? drops : shown} focus={focus} select={setSel} />
            <p className="drop-detail">{focus && dropWhy(focus, craftMin)}</p>
            <div className="row">
              <label className="check">
                <input type="checkbox" checked={showHidden} disabled={!hidden.length} onChange={(e) => setShowHidden(e.target.checked)} /> {hidden.length ? `Also show the ${hidden.length} example drop${hidden.length === 1 ? "" : "s"} the filter hides here` : "The filter hides none of these example drops here"}
              </label>
            </div>
            <p className="muted">
              Gold border, yellow star and beam: what your guide names. Green border and circle: the other Augury rules. Everything else looks the way the
              base filter styles it. The drops are samples for this point in the game; hover one to see which rule decides its look.
            </p>
          </>
        )}
      </section>
      {stop && s.lootFilter.items && <LooksPanel s={s} at={at} />}
      <LootFilterPanel s={s} />
    </>
  );
}

// ---- Item looks: the user's own look for any item, written first in the filter ----

type FilterStyle = Drop["style"];
type ItemLook = Settings["lootFilter"]["looks"][string];
type Row = NonNullable<ViewState["lootFilter"]["items"]>["items"][number];
const FILTER_COLOURS = Object.keys(GAME_COLOUR);
const SHAPES = Object.keys(ICON_SHAPE);
const RARITY_OPTIONS = ["Normal", "Magic", "Rare", "Unique"] as const;
const WORD_COLOURS: [string, number[]][] = [
  ["red", [230, 30, 30]], ["orange", [255, 140, 20]], ["yellow", [250, 225, 40]], ["green", [40, 190, 60]], ["cyan", [40, 215, 215]],
  ["blue", [50, 90, 250]], ["purple", [150, 70, 240]], ["pink", [255, 110, 200]], ["brown", [140, 85, 40]], ["white", [245, 245, 245]],
  ["grey", [128, 128, 128]], ["black", [0, 0, 0]],
];
const colourWord = (c: readonly number[]) => {
  const dist = (w: number[]) => w.reduce((d, v, i) => d + (v - c[i]) ** 2, 0);
  return WORD_COLOURS.reduce((best, w) => (dist(w[1]) < dist(best[1]) ? w : best))[0];
};
const toHex = (c?: readonly number[]) => (c ? `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("")}` : "#000000");
const fromHex = (h: string, alpha = 255): [number, number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(alpha) as [number, number, number, number];

/** What NeverSink's PoE2 filter (v1.0.1a) plays sounds 1-6 for, read from its blocks' type and tier, so a sound means
 *  something without hearing it. */
const NEVERSINK_SOUND = ["valuable", "worth a look", "uniques and good rares", "waystones", "high waystones", "top drops"];

/** A look in words, for the effects list and its search: "red text on white, red border, huge, red star icon, red beam, sound 6". */
function lookWords(st: FilterStyle): string {
  const w: string[] = [];
  if (st.text) w.push(`${colourWord(st.text)} text${st.background && st.background[3] > 120 ? ` on ${colourWord(st.background)}` : ""}`);
  if (st.border && st.border[3] > 0) w.push(`${colourWord(st.border)} border`);
  w.push(st.fontSize >= 42 ? "huge" : st.fontSize >= 38 ? "big" : st.fontSize <= 28 ? "small" : "normal size");
  if (st.icon) w.push(`${st.icon.colour.toLowerCase()} ${st.icon.shape.toLowerCase()} icon`);
  if (st.beam) w.push(`${st.beam.colour.toLowerCase()} beam${st.beam.temp ? " on drop" : ""}`);
  if (st.sound) w.push(/^\d+$/.test(st.sound.id) ? `sound ${st.sound.id}` : "own sound");
  return w.join(", ");
}

/** The item's name in its look, small, for lists. */
function LookChip({ name, st, kind, hidden }: { name: string; st?: FilterStyle; kind: string; hidden?: boolean }) {
  const border = st?.border && st.border[3] > 0 ? rgba(st.border) : undefined;
  return (
    <span
      className={`look-chip${hidden ? " hidden" : ""}`}
      style={{ color: rgba(st?.text) ?? DROP_COLOUR[kind], background: rgba(st?.background) ?? DEFAULT_BG, borderColor: border ?? "transparent" }}
    >
      {name}
    </span>
  );
}

const rowKind = (r: Row, rarity?: string): Drop["kind"] => ((r.group === "Gear bases" ? (rarity ?? "Normal") : r.group === "Gems" ? "Gem" : "Currency") as Drop["kind"]);

/** Item looks: pick any item (searchable), see how it drops at the lever's point, and give it your own look: one of the
 *  looks the filter already uses (searchable) or colours, size, minimap icon, beam and sound by hand. Your looks go first
 *  in the file. Edits are saved once you stop changing them for a moment. */
function LooksPanel({ s, at }: { s: ViewState; at: number }) {
  const lf = s.settings.lootFilter;
  const data = s.lootFilter.items!;
  const stop = s.lootFilter.preview[at];
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("All");
  const [sel, setSel] = useState("Divine Orb");
  const [eq, setEq] = useState("");
  const [draft, setDraft] = useState<{ name: string; look?: ItemLook }>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef<{ name: string; look?: ItemLook }>(undefined);
  const latest = useRef(s.settings.lootFilter); // the timer and unmount fire after newer state came in
  latest.current = s.settings.lootFilter;
  const flush = () => {
    clearTimeout(timer.current);
    const p = pending.current;
    pending.current = undefined;
    if (!p) return;
    const looks = { ...latest.current.looks };
    if (p.look) looks[p.name] = p.look;
    else delete looks[p.name];
    send({ type: "settings:update", settings: { lootFilter: { ...latest.current, looks } } });
  };
  const put = (name: string, look?: ItemLook) => {
    setDraft({ name, look });
    pending.current = { name, look };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 450);
  };
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = ["All", ...new Set(data.items.map((r) => r.group)), "Changed"];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = data.items.filter(
    (r) => (group === "All" || (group === "Changed" ? r.name in lf.looks : r.group === group)) && words.every((w) => r.name.toLowerCase().includes(w)),
  );
  const row = data.items.find((r) => r.name === sel) ?? data.items[0];
  const saved = lf.looks[row.name];
  const look = draft?.name === row.name ? draft.look : saved;
  const idx = row.at[at];
  const fromFilter = idx >= 0 ? data.looks[idx] : undefined;
  // hidden here: start from the look the filter gives it where it still shows (the nearest earlier point first)
  const shownAt = [...row.at.slice(0, at + 1)].reverse().concat(row.at.slice(at + 1)).find((i) => i >= 0);
  const st: FilterStyle = look?.style ?? (shownAt !== undefined ? data.looks[shownAt].style : { fontSize: 32, dropSound: true });
  const shown = look ? !look.hide : idx >= 0;
  const kind = rowKind(row, look?.rarity);
  const change = (v: Partial<FilterStyle>) => put(row.name, { ...look, hide: false, style: { ...st, ...v } });
  const pick = (name: string) => {
    flush();
    setDraft(undefined);
    setSel(name);
  };

  // the looks the filter already gives items, once each, best first: more effects, bigger text
  const effects = [...new Map(data.looks.map((l) => [JSON.stringify(l.style), l])).values()]
    .map((l) => ({ ...l, words: lookWords(l.style), from: blockName(l) }))
    .sort((a, b) => b.words.split(", ").length - a.words.split(", ").length || b.style.fontSize - a.style.fontSize);
  // "red beam, star": each part between commas is a phrase, so "pink beam" doesn't find a pink border with a yellow beam
  const phrases = eq.toLowerCase().split(",").map((p) => p.trim().replace(/\s+/g, " ")).filter(Boolean);
  const found = effects.filter((e) => phrases.every((p) => `${e.words}, ${e.from}`.toLowerCase().includes(p)));
  const drop: Drop = { name: row.name, kind, shown, style: st, by: look ? "you" : (fromFilter?.by ?? "none"), block: fromFilter?.block ?? "", line: 0 };
  const status = look
    ? look.hide
      ? `You hid it${look.rarity ? ` (${look.rarity.toLowerCase()} only)` : ""}.`
      : `Your look${look.rarity ? ` (${look.rarity.toLowerCase()} only)` : ""}.`
    : idx < 0
      ? `Hidden here by the base filter.`
      : fromFilter?.by === "none"
        ? "No block matches: the game's default look."
        : `${fromFilter?.by === "augury" ? "Augury's" : "The base filter's"} look "${blockName(fromFilter!)}".`;

  return (
    <section className="panel looks">
      <h2>Item looks</h2>
      <p className="muted">
        Give any item your own look, or hide it. Your looks come first in the filter, so they win over Augury and NeverSink at every point of the game.
        Filters see an item's base, not its unique name.
      </p>
      <div className="looks-grid">
        <div className="looks-list">
          <input type="search" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" />
          <div className="chips">
            {groups.map((g) => (
              <button key={g} className={g === group ? "chip on" : "chip"} onClick={() => setGroup(g)}>
                {g === "Changed" ? `Changed (${Object.keys(lf.looks).length})` : g}
              </button>
            ))}
          </div>
          <ul role="listbox" aria-label="Items">
            {list.slice(0, 150).map((r) => {
              const i = r.at[at];
              return (
                <li key={r.name} role="option" aria-selected={r === row} className={r === row ? "on" : undefined} onClick={() => pick(r.name)}>
                  <LookChip name={r.name} st={i >= 0 ? data.looks[i].style : undefined} kind={rowKind(r, lf.looks[r.name]?.rarity)} hidden={i < 0} />
                  <span className={i < 0 ? "tag bad" : "tag"}>{r.name in lf.looks ? "yours" : i < 0 ? "hidden" : ""}</span>
                </li>
              );
            })}
            {list.length > 150 && <li className="more muted">{list.length - 150} more: search to narrow the list</li>}
            {!list.length && <li className="more muted">Nothing matches.</li>}
          </ul>
        </div>
        <div className="looks-edit">
          <div className="looks-head">
            <b>{row.name}</b>
            <span className="muted">
              {row.cls || row.group} · {stop.label.toLowerCase()}, {LEVER_HINT[stop.id]}
            </span>
          </div>
          <DropScene drops={[drop]} select={() => undefined} small />
          <p className="drop-detail">{status}</p>
          <div className="row">
            <div className="seg" role="group" aria-label="Show or hide">
              <button className={shown ? "on" : undefined} onClick={() => put(row.name, { ...look, hide: false, style: st })}>
                Show
              </button>
              <button className={!shown ? "on" : undefined} onClick={() => put(row.name, { ...look, hide: true, style: st })}>
                Hide
              </button>
            </div>
            {row.group === "Gear bases" && (
              <label className="inline-field">
                For
                <select
                  value={look?.rarity ?? ""}
                  onChange={(e) => put(row.name, { hide: !shown, style: st, rarity: (e.target.value || undefined) as ItemLook["rarity"] })}
                >
                  <option value="">every rarity</option>
                  {RARITY_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r.toLowerCase()} only
                    </option>
                  ))}
                </select>
              </label>
            )}
            {saved && (
              <button className="ghost" onClick={() => put(row.name, undefined)}>
                Back to the filter's look
              </button>
            )}
          </div>
          <fieldset className="look-controls" disabled={!shown}>
            <label>
              Text
              <input type="color" value={toHex(st.text ?? [200, 200, 200])} onChange={(e) => change({ text: fromHex(e.target.value) })} />
            </label>
            <label>
              Border
              <span className="pair">
                <input type="color" value={toHex(st.border)} onChange={(e) => change({ border: fromHex(e.target.value) })} />
                <input type="checkbox" aria-label="No border" title="No border" checked={!st.border || st.border[3] === 0} onChange={(e) => change({ border: e.target.checked ? undefined : [200, 200, 200, 255] })} />
                <span className="muted">none</span>
              </span>
            </label>
            <label>
              Background
              <input type="color" value={toHex(st.background ?? [0, 0, 0])} onChange={(e) => change({ background: fromHex(e.target.value, st.background?.[3] ?? 240) })} />
            </label>
            <label>
              Size {st.fontSize}
              <input type="range" min={18} max={45} step={1} value={st.fontSize} onChange={(e) => change({ fontSize: Number(e.target.value) })} />
            </label>
            <label>
              Minimap icon
              <span className="pair">
                <select value={st.icon ? String(st.icon.size) : ""} onChange={(e) => change({ icon: e.target.value === "" ? undefined : { colour: st.icon?.colour ?? "White", shape: st.icon?.shape ?? "Circle", size: Number(e.target.value) } })}>
                  <option value="">none</option>
                  <option value="0">large</option>
                  <option value="1">medium</option>
                  <option value="2">small</option>
                </select>
                {st.icon && (
                  <>
                    <select value={st.icon.colour} onChange={(e) => change({ icon: { ...st.icon!, colour: e.target.value } })} aria-label="Icon colour">
                      {FILTER_COLOURS.map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <select value={st.icon.shape} onChange={(e) => change({ icon: { ...st.icon!, shape: e.target.value } })} aria-label="Icon shape">
                      {SHAPES.map((c) => <option key={c} value={c}>{c === "UpsideDownHouse" ? "Upside-down house" : c}</option>)}
                    </select>
                  </>
                )}
              </span>
            </label>
            <label>
              Beam
              <span className="pair">
                <select value={st.beam?.colour ?? ""} onChange={(e) => change({ beam: e.target.value ? { colour: e.target.value, temp: st.beam?.temp ?? false } : undefined })}>
                  <option value="">none</option>
                  {FILTER_COLOURS.map((c) => <option key={c}>{c}</option>)}
                </select>
                {st.beam && (
                  <label className="check">
                    <input type="checkbox" checked={st.beam.temp} onChange={(e) => change({ beam: { ...st.beam!, temp: e.target.checked } })} /> only while it drops
                  </label>
                )}
              </span>
            </label>
            <label>
              Sound
              <span className="pair">
                <select
                  value={st.sound && /^\d+$/.test(st.sound.id) ? st.sound.id : st.sound ? "own" : ""}
                  onChange={(e) => change({ sound: e.target.value ? { id: e.target.value, volume: st.sound?.volume ?? 300, via: "PlayAlertSound" } : undefined })}
                >
                  <option value="">none</option>
                  {st.sound && !/^\d+$/.test(st.sound.id) && <option value="own" disabled>{st.sound.id}</option>}
                  {Array.from({ length: 16 }, (_, i) => <option key={i} value={String(i + 1)}>sound {i + 1}{NEVERSINK_SOUND[i] ? ` (NeverSink: ${NEVERSINK_SOUND[i]})` : ""}</option>)}
                </select>
                {st.sound && (
                  <span className="pair muted">
                    volume
                    <input type="range" min={0} max={300} step={10} value={st.sound.volume} aria-label="Volume" onChange={(e) => change({ sound: { ...st.sound!, volume: Number(e.target.value) } })} />
                    {st.sound.volume}
                  </span>
                )}
              </span>
            </label>
          </fieldset>
          <div className="effects">
            <input type="search" placeholder="Find a look the filter uses: red beam, star, currency" value={eq} onChange={(e) => setEq(e.target.value)} aria-label="Search looks" />
            <ul>
              {found.slice(0, 6).map((e) => (
                <li key={JSON.stringify(e.style)}>
                  <button onClick={() => put(row.name, { ...look, hide: false, style: e.style })} title="Use this look">
                    <LookChip name={row.name} st={e.style} kind={kind} />
                    <span className="effect-text">
                      {e.words}
                      <span className="muted effect-from">used for {e.from}</span>
                    </span>
                  </button>
                </li>
              ))}
              {!found.length && <li className="more muted">No look matches.</li>}
            </ul>
            <p className="muted">
              {found.length} of {effects.length} looks. The game's sounds 1-16 can't play here. To hear one, give it to a common drop such as Gold, press the filter's reload button under Options &gt; UI in game, and kill a few monsters.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** NeverSink's version in use, the update check and the way back to the app's own copy. */
function NeverSinkVersion({ ns }: { ns: NonNullable<ViewState["lootFilter"]["neverSink"]> }) {
  const from = ns.downloaded ? `downloaded ${new Date(ns.downloaded).toLocaleDateString([], { day: "numeric", month: "short" })}` : "comes with the app";
  return (
    <div className="row ns-version">
      <span>
        NeverSink's filter <b>{ns.version}</b>, {from}.{" "}
        <span className={ns.error ? "bad" : "muted"}>
          {ns.checking
            ? "Checking GitHub..."
            : ns.error
              ? ns.error
              : ns.latest
                ? `Version ${ns.latest} is out.`
                : ns.checked
                  ? `Up to date (checked ${clock(ns.checked)}).`
                  : ""}
        </span>
      </span>
      {ns.latest && !ns.checking ? (
        <button className="primary" onClick={() => send({ type: "filter:update" })}>
          Update to {ns.latest}
        </button>
      ) : (
        <button className="ghost" disabled={ns.checking} onClick={() => send({ type: "filter:check" })}>
          Check for update
        </button>
      )}
      {ns.downloaded && (
        <button className="ghost" onClick={() => send({ type: "filter:bundled" })}>
          Use the app's version ({ns.bundled})
        </button>
      )}
    </div>
  );
}

function LootFilterPanel({ s }: { s: ViewState }) {
  const lf = s.settings.lootFilter;
  const f = s.lootFilter;
  const set = (v: Partial<Settings["lootFilter"]>) => send({ type: "settings:update", settings: { lootFilter: { ...lf, ...v } } });
  return (
    <section className="panel">
      <h2>Filter settings</h2>
      <label className="check">
        <input type="checkbox" checked={lf.enabled} onChange={(e) => set({ enabled: e.target.checked })} /> Write a loot filter for my guide (ExilesAugury.filter in the
        game's folder)
      </label>
      <p className="muted">
        Highlights what your guide needs, on top of a normal loot filter. Every campaign stage gets its own rules by area level, so the file stays the same while you
        level. In maps it follows your current stage. It never hides anything: the base filter decides that.
      </p>
      {lf.enabled && (
        <>
          <label className="field">
            Base filter
            <select value={lf.base} onChange={(e) => set({ base: e.target.value })}>
              <option value="">NeverSink's filter (comes with the app)</option>
              {[...new Set([...f.bases, ...(lf.base ? [lf.base] : [])])].map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          {lf.base ? (
            <p className="muted">Your own filter is used unchanged in the campaign and in maps.</p>
          ) : (
            <div className="row strictness">
              {(
                [
                  ["mapsEarly", "Maps tier 1-10"],
                  ["mapsLate", "Maps tier 11+"],
                ] as const
              ).map(([k, label]) => (
                <label key={k}>
                  {label}
                  <select value={lf[k]} onChange={(e) => set({ [k]: e.target.value as Strictness })}>
                    {Object.entries(STRICTNESS_NAME).map(([v, name]) => (
                      <option key={v} value={v}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <span className="muted">The campaign stays Regular. Stricter hides more of what your guide doesn't need; Augury's highlights always show.</span>
            </div>
          )}
          {!lf.base && f.neverSink && <NeverSinkVersion ns={f.neverSink} />}
          {FILTER_RULES.map(([k, label]) => (
            <label className="check" key={k}>
              <input type="checkbox" checked={lf[k]} onChange={(e) => set({ [k]: e.target.checked })} /> {label}
            </label>
          ))}
          <p className="muted">
            What your guide names (bases, uniques, flasks and charms) gets a gold border and a star on the minimap; the rest a green border.{" "}
            {f.error
              ? f.error
              : f.written
                ? `Written at ${clock(f.written)} for ${f.stages} stage${f.stages === 1 ? "" : "s"}. In game, pick ExilesAugury once under Options > UI (scroll down to the item filter). After you load another guide or change these settings, press the reload button next to it.`
                : s.guide.stages.length
                  ? "Writing..."
                  : "Load a guide first."}
          </p>
        </>
      )}
    </section>
  );
}

function Num({ label, value, onChange }: { label: string; value: number | null; onChange: (v: string) => void }) {
  return (
    <label className="field inline">
      <span className="grow">{label}</span>
      <input type="number" className="num" defaultValue={value ?? ""} onBlur={(e) => onChange(e.target.value)} />
    </label>
  );
}
