import { useEffect, useState } from "react";
import type { SherpaCommand, Settings, ViewState } from "../shared/types";
import logoUrl from "../../branding/logo.svg";

type Tab = "coach" | "guide" | "settings";
const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

/** Reads Maxroll .build files picked or dropped by the user and hands them to the engine. */
async function importBuildFiles(list: FileList | null | undefined) {
  const picked = Array.from(list ?? []).filter((f) => /\.(build|json)$/i.test(f.name));
  if (picked.length) void send({ type: "guide:import", files: await Promise.all(picked.map(async (f) => ({ name: f.name, text: await f.text() }))) });
}

export function App() {
  const [state, setState] = useState<ViewState | null>(null);
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get("tab") as Tab) || "coach");
  useEffect(() => {
    void window.sherpa.getState().then(setState);
    return window.sherpa.onState(setState);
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
          Exile Sherpa
        </span>
        <span className="who">
          {state.character
            ? `${state.character.summary.replace(/ \((.*)\)$/, " · $1")}${state.character.liveLevel ? ` · live level ${state.character.liveLevel}` : ""}`
            : "No character yet"}
        </span>
        <nav>
          {(["coach", "guide", "settings"] as Tab[]).map((t) => (
            <button key={t} className={tab === t ? "tab active" : "tab"} onClick={() => setTab(t)}>
              {t === "coach" ? "Coach" : t === "guide" ? "Guide" : "Settings"}
            </button>
          ))}
        </nav>
      </header>
      <main className={tab === "coach" ? "main-coach" : "main-page"}>
        {state.pendingPob && <PobPrompt summary={state.pendingPob.summary} />}
        {state.errors.length > 0 && (
          <div className="banner error">
            {state.errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        {tab === "coach" && <Coach s={state} goGuide={() => setTab("guide")} />}
        {tab === "guide" && <GuideTab s={state} />}
        {tab === "settings" && <SettingsTab s={state} />}
      </main>
      <footer className="notice">
        <span>Fan-made, read-only tool. Not affiliated with or endorsed by Grinding Gear Games.</span>
        <span className="status-line">
          Prices: {priceLabel(state)} · Client.txt: {state.log.found ? `watching${state.log.activeChar ? ` (${state.log.activeChar})` : ""}` : "not found"}
          {state.hotkeyError && <span className="warn"> · {state.hotkeyError}</span>}
        </span>
      </footer>
    </div>
  );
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

const SLOT_NAME: Record<string, string> = { "Weapon 1": "Weapon", "Body Armour": "Body" };
const STATE_TEXT = { survival: "survival gap", mods: "guide mods missing", ok: "on target" } as const;
const TIER_TAG: Record<number, [string, string]> = {
  1: ["SURVIVAL", "red"],
  2: ["PERMANENT", "orange"],
  3: ["CORE BUILD", "blue"],
  4: ["GEAR", "green"],
  5: ["NEXT STAGE", "gold"],
};
const KIND: Record<string, [string, string]> = { Equip: ["EQUIP", "green"], Sell: ["SELL", "yellow"], "Craft base": ["CRAFT", "blue"], Salvage: ["SALVAGE", "salvage"] };
type V = ViewState["recentVerdicts"][number];

function Coach({ s, goGuide }: { s: ViewState; goGuide: () => void }) {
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
          <section className="card">
            <h2>Your gear vs the guide</h2>
            <div className="doll">
              {doll!.map((d) => (
                <button key={d.slot} className={`tile st-${d.state}${d.slot === cur!.slot ? " on" : ""}`} aria-pressed={d.slot === cur!.slot} onClick={() => setSlot(d.slot)}>
                  <span className="tile-name">{SLOT_NAME[d.slot] ?? d.slot}</span>
                  <span className="tile-state">{d.short}</span>
                </button>
              ))}
            </div>
            <div className="legend">
              <span><i className="sw red" /> survival gap</span>
              <span><i className="sw orange" /> guide mods missing</span>
              <span><i className="sw green" /> on target</span>
            </div>
          </section>
          <section className="right">
            <SlotDetail d={cur!} />
            <section className="card todo">
              <h2>Before the next stage, do</h2>
              <div className="todo-grid">
                {(s.ranking?.activities ?? []).slice(0, 3).map((a, i) => {
                  const [tag, tone] = TIER_TAG[a.tier];
                  return (
                    <div key={i} className="todo-card">
                      <div className={`tag ${tone}`}>{tag}</div>
                      {a.title}
                    </div>
                  );
                })}
                {!s.ranking?.activities.length && <div className="muted">Nothing left to do for this stage.</div>}
              </div>
            </section>
          </section>
        </div>
      ) : (
        <div className="empty">
          <p>To get started:</p>
          <ol>
            <li>
              Export each stage of your guide from Maxroll's build planner as a <code>.build</code> file and drop them all on this window (or use the{" "}
              <a onClick={goGuide}>Guide</a> page). A Path of Building code per stage works too: copy it and choose "Add as guide stage".
            </li>
            <li>Import your own character in Path of Building, copy its code and choose "Use as character".</li>
          </ol>
          <p className="muted">Exile Sherpa watches the clipboard for codes and for items you copy in game with Ctrl+C.</p>
          <button onClick={() => send({ type: "demo:load" })}>Load demo data</button>
        </div>
      )}
      <Inventory
        verdicts={s.recentVerdicts}
        picked={Math.min(picked, Math.max(0, s.recentVerdicts.length - 1))}
        pick={(i) => {
          setPicked(i);
          const v = s.recentVerdicts[i];
          if (v?.slot && doll?.some((d) => d.slot === v.slot)) setSlot(v.slot);
        }}
      />
    </div>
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

function SlotDetail({ d }: { d: NonNullable<ViewState["doll"]>[number] }) {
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
          {d.craft && <span className="muted">{d.craft}</span>}
        </div>
      )}
    </section>
  );
}

function Inventory({ verdicts, picked, pick }: { verdicts: V[]; picked: number; pick: (i: number) => void }) {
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
          </div>
          <div className="verdict-side">
            <button className="ghost" title="Clear" onClick={() => send({ type: "verdict:dismiss" })}>
              ✕
            </button>
            <span className="muted small-text">{v.slot ? `Compared with your ${v.slot}` : "No gear slot"}</span>
          </div>
        </div>
      ) : (
        <div className="verdict-card empty-card muted">Copy an item in game with Ctrl+C: its verdict (equip, sell, craft or salvage) shows here.</div>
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
  const [itemText, setItemText] = useState("");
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
      <section className="panel">
        <h2>Check an item</h2>
        <textarea rows={3} value={itemText} onChange={(e) => setItemText(e.target.value)} placeholder="Item text (Ctrl+C in game) — copying in game works too" />
        <button onClick={() => send({ type: "item:check", text: itemText })} disabled={!itemText.trim()}>
          Get verdict
        </button>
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
        <label className="field">
          Overlay show/hide shortcut
          <input defaultValue={st.hotkey} onBlur={(e) => set({ hotkey: e.target.value.trim() || st.hotkey })} />
          {s.hotkeyError && <span className="warn">{s.hotkeyError}</span>}
        </label>
        <label className="check">
          <input type="checkbox" checked={st.alwaysOnTop} onChange={(e) => set({ alwaysOnTop: e.target.checked })} /> Always on top
        </label>
        <label className="check">
          <input type="checkbox" checked={st.clipboardWatch} onChange={(e) => set({ clipboardWatch: e.target.checked })} /> Watch clipboard for PoB codes and item text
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
          A small pill (and optional card) over the game with your next step, your best upgrade and the last copied item. Drag it by its ⋮⋮ grip; the position is
          remembered per monitor. Clicks pass through it to the game everywhere except the pill and the card. Use windowed fullscreen in game.
        </div>
        <label className="check">
          <input type="checkbox" checked={st.overlay.enabled} onChange={(e) => set({ overlay: { ...st.overlay, enabled: e.target.checked } })} /> Show the overlay (
          {st.hotkey.replace("CommandOrControl", "Ctrl")})
        </label>
        <label className="check">
          <input type="checkbox" checked={st.overlay.card} onChange={(e) => set({ overlay: { ...st.overlay, card: e.target.checked } })} /> Show the card under the pill
          (or click the pill)
        </label>
        <button onClick={() => send({ type: "overlay:reset" })}>Reset position</button>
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
          <img src={logoUrl} alt="Exile Sherpa logo" width={48} height={48} />
          <span>Exile Sherpa {s.version}</span>
        </p>
        <p>Read-only: it reads the clipboard and Client.txt only. No game memory, no automated input, no GGG API.</p>
        <p>Not affiliated with or endorsed by Grinding Gear Games. Path of Exile is a trademark of Grinding Gear Games.</p>
        <p>
          Uses data from Path of Building Community (PoE2, MIT), trade stat ids from Exiled Exchange 2 (MIT) and prices from poe.ninja. See THIRD_PARTY_NOTICES.md in
          the install folder.
        </p>
      </section>
    </>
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
