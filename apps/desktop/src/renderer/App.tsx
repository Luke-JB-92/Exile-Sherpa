import { useEffect, useState } from "react";
import type { Recommendation } from "@exile-sherpa/core";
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
          <img className="logo" src={logoUrl} alt="" width={22} height={22} />
          Exile Sherpa
        </span>
        <nav>
          {(["coach", "guide", "settings"] as Tab[]).map((t) => (
            <button key={t} className={tab === t ? "tab active" : "tab"} onClick={() => setTab(t)}>
              {t === "coach" ? "Coach" : t === "guide" ? "Guide" : "Settings"}
            </button>
          ))}
        </nav>
      </header>
      <main>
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
      <footer className="notice">Fan-made, read-only tool. Not affiliated with or endorsed by Grinding Gear Games.</footer>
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

function Coach({ s, goGuide }: { s: ViewState; goGuide: () => void }) {
  const lvl = s.character ? (s.character.liveLevel ? `${s.character.liveLevel} (code: ${s.character.codeLevel})` : String(s.character.codeLevel)) : "–";
  return (
    <>
      {s.hint && (
        <div className="banner hint">
          <span>{s.hint}</span>
          <button className="ghost" onClick={() => send({ type: "hint:dismiss" })}>
            ✕
          </button>
        </div>
      )}
      {s.verdict && <VerdictCard v={s.verdict} />}
      <div className="status">
        <div>
          <span className="muted">Character</span> {s.character ? s.character.summary : "none yet"}
          {s.character && <span className="muted"> · level {lvl}</span>}
        </div>
        <div className="row">
          <span className="muted">Stage</span>
          <select
            value={s.settings.stageOverride ?? ""}
            onChange={(e) => send({ type: "settings:update", settings: { stageOverride: e.target.value || null } })}
          >
            <option value="">Auto by level{s.stage && !s.settings.stageOverride ? `: ${s.stage.label}` : ""}</option>
            {s.guide.stages.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label} (lvl {st.level})
              </option>
            ))}
          </select>
        </div>
      </div>
      {!s.character || !s.guide.stages.length ? (
        <div className="empty">
          <p>To get started:</p>
          <ol>
            <li>
              Export each stage of your guide from Maxroll's build planner as a <code>.build</code> file and drop them all here (or use the <a onClick={goGuide}>Guide</a> page).
              A Path of Building code per stage works too: copy it and choose "Add as guide stage".
            </li>
            <li>Import your own character in Path of Building, copy its code and choose "Use as character".</li>
          </ol>
          <p className="muted">
            Exile Sherpa watches the clipboard for codes. You can also paste them on the <a onClick={goGuide}>Guide</a> page.
          </p>
          <button onClick={() => send({ type: "demo:load" })}>Load demo data</button>
        </div>
      ) : (
        <>
          <Panel title="Next best activity" items={s.ranking?.activities ?? []} empty="Nothing to do for this stage." />
          <Panel title="Next best gear slot" items={s.ranking?.gear ?? []} empty="Gear matches the guide stage." />
        </>
      )}
      <div className="footline muted">
        Prices: {priceLabel(s)} · Client.txt: {s.log.found ? `watching${s.log.activeChar ? ` (${s.log.activeChar})` : ""}` : "not found"}
        {s.hotkeyError && <div className="warn">{s.hotkeyError}</div>}
      </div>
    </>
  );
}

function priceLabel(s: ViewState): string {
  const p = s.prices;
  if (p.status === "offline") return "offline mode";
  if (p.status === "none") return "none yet";
  const age = p.fetchedAt ? Math.round((Date.now() - p.fetchedAt) / 60000) : undefined;
  return `${p.count} from poe.ninja${age !== undefined ? `, ${age} min old` : ""}${p.status === "stale" ? " (stale)" : ""}`;
}

const TIER_LABEL = ["", "Survival", "Permanent", "Core build", "Gear target", "Next stage"];

function Panel({ title, items, empty }: { title: string; items: Recommendation[]; empty: string }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <div className="muted">{empty}</div>
      ) : (
        <ol>
          {items.map((r, i) => (
            <li key={i} className={`tier${r.tier}`}>
              <div className="rec-title">
                <span className="tier-badge" title={`Tier ${r.tier}`}>
                  {TIER_LABEL[r.tier]}
                </span>
                {r.title}
              </div>
              {r.how && (
                <div className="how">
                  How: {r.how}
                  {r.url && (
                    <>
                      {" "}
                      <a onClick={() => send({ type: "open:url", url: r.url! })}>open trade search ↗</a>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function VerdictCard({ v }: { v: NonNullable<ViewState["verdict"]> }) {
  const cls = v.verdict === "Equip" ? "equip" : v.verdict === "Sell" ? "sell" : v.verdict === "Craft base" ? "craft" : "salvage";
  return (
    <section className={`verdict ${cls}`}>
      <div className="verdict-head">
        <span className="verdict-kind">{v.verdict}</span>
        <span className="verdict-item">{v.itemName}</span>
        <button className="ghost" onClick={() => send({ type: "verdict:dismiss" })}>
          ✕
        </button>
      </div>
      <div className="verdict-headline">{v.headline}</div>
      <ul>
        {v.reasons.map((r, i) => (
          <li key={i} className={r.startsWith("+") ? "plus" : r.startsWith("-") ? "minus" : ""}>
            {r}
          </li>
        ))}
      </ul>
    </section>
  );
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
          Show/hide shortcut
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
