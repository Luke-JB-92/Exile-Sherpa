import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "./overlay.css";
import type { SherpaCommand, ViewState } from "../shared/types";
import { keyLabel, overlayText } from "./overlayText";
import { TreeMap } from "./tree";
import logoUrl from "../../branding/logo.svg";

const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

/** In-game panel: the window is the panel. Move it by the grip, size it by the corner handle. */
function Overlay() {
  const [s, setS] = useState<ViewState | null>(null);
  const drag = useRef<{ sx: number; sy: number; wx: number; wy: number } | null>(null);
  const [busy, setBusy] = useState<"" | "move" | "size">("");
  useEffect(() => {
    void window.sherpa.getState().then(setS);
    return window.sherpa.onState(setS);
  }, []);
  if (!s) return null;
  const t = overlayText(s);
  const o = s.settings.overlay;
  // Only the grip, the handle and the buttons take the mouse; everything else passes through to the game.
  const hot = {
    onPointerEnter: () => !busy && void send({ type: "overlay:hover", over: true }),
    onPointerLeave: () => !busy && void send({ type: "overlay:hover", over: false }),
  };
  const toggle = () => send({ type: "settings:update", settings: { overlay: { ...o, card: !o.card } } });
  // "Passive" opens the card on the passive map, or goes back to the steps.
  const treeOn = o.card && !!o.tree;
  const passive = (
    <button className={`link${treeOn ? " on" : ""}`} title={treeOn ? "Back to the steps" : "Where is the next passive node?"} {...hot} onClick={() => send({ type: "settings:update", settings: { overlay: { ...o, card: true, tree: !treeOn } } })}>
      Passive
    </button>
  );
  const grip = (
    <span
      className="grip"
      title="Drag to move"
      {...hot}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { sx: e.screenX, sy: e.screenY, wx: window.screenX, wy: window.screenY };
        setBusy("move");
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) void send({ type: "overlay:move", x: d.wx + e.screenX - d.sx, y: d.wy + e.screenY - d.sy });
      }}
      onPointerUp={() => {
        drag.current = null;
        setBusy("");
        void send({ type: "overlay:moved" });
      }}
    >
      ⋮⋮
    </span>
  );
  // The size follows the mouse in the main process (it knows the real cursor and window bounds).
  const handle = (
    <span
      className={`handle${o.card ? "" : " x"}`}
      title={o.card ? "Drag to resize" : "Drag to set the width"}
      {...hot}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setBusy("size");
        void send({ type: "overlay:resize", phase: "start" });
      }}
      onPointerMove={() => busy === "size" && void send({ type: "overlay:resize", phase: "move" })}
      onPointerUp={() => {
        setBusy("");
        void send({ type: "overlay:resize", phase: "end" });
      }}
    />
  );
  const gaps = t.gaps && (
    <span className="gaps" title="Gear slots that need work">
      <i className="dia red" />
      {t.gaps}
    </span>
  );
  const keys = (k: string) => (
    <span className="keys">
      {keyLabel(k)
        .split("+")
        .map((x) => (
          <kbd key={x}>{x}</kbd>
        ))}
    </span>
  );

  return (
    <div className={`panel${busy ? " busy" : ""}${o.card ? " open" : ""}${(o.opacity ?? 100) < 100 ? " see" : ""}`} style={{ "--bg-a": `${o.opacity ?? 100}%` } as CSSProperties}>
      <i className="dia cap l" />
      <i className="dia cap r" />
      <div className="bar">
        {grip}
        <img src={logoUrl} alt="" width={16} height={16} />
        {o.card ? (
          <>
            <span className="who">{t.who || "Exile's Augury"}</span>
            {gaps}
            <span className="spacer" />
            {keys(s.settings.cardHotkey)}
            {passive}
            <button className="link" title="Show one line" {...hot} onClick={toggle}>
              Less
            </button>
          </>
        ) : (
          <>
            {t.notice && <span className="gold">{t.notice.title}</span>}
            {t.town && !t.notice && <span className="gold">Save PoB</span>}
            {gaps}
            <button className="next" title="Show more" {...hot} onClick={toggle}>
              {t.next}
            </button>
            {passive}
          </>
        )}
        {!o.card && handle}
      </div>
      {o.card && (
        <div className="body">
          {treeOn ? (
            <FindIt s={s} />
          ) : (
            <>
              {t.town && (
                <div className="town">
                  {t.town.text}
                  {t.town.more && <span className="more"> · {t.town.more}</span>}
                </div>
              )}
              {t.notice && (
                <div className="town">
                  {t.notice.title}: {t.notice.text} · {t.notice.more}
                </div>
              )}
              {t.rows.map((r) => (
                <div key={r.label} className="row">
                  <span className="label">{r.label}</span>
                  <div className="cell">
                    <div className="text" title={r.text}>
                      {r.text}
                    </div>
                    {r.sub && (
                      <div className="sub" title={r.sub}>
                        {r.sub}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {!t.rows.length && <div className="row empty">{t.next}</div>}
            </>
          )}
          {handle}
        </div>
      )}
    </div>
  );
}

const KIND = ["small node", "notable", "keystone", "jewel socket", "class start"];

/** Find-it card: the next passive node on a small map, with the word for the game's tree search. */
function FindIt({ s }: { s: ViewState }) {
  const t = s.trail;
  const step = t?.steps[t.focus];
  if (!t || !step) return <div className="row empty">{t ? "Every node of this stage's path is taken." : "Load a Maxroll guide in the app to see the passive path."}</div>;
  return (
    <div className="find">
      <div className="find-head">
        <span className="gold">{step.name}</span>
        <span className="sub">
          {KIND[step.kind]}
          {t.unspent ? ` · ${t.unspent} to spend` : ""}
        </span>
      </div>
      {t.map && <TreeMap map={t.map} small />}
      <div className="sub">Search "{step.name}" in the passive tree</div>
    </div>
  );
}

/** Item pill: its own small window, shown by the main process for a while after each Ctrl+C. */
function Pill() {
  const [s, setS] = useState<ViewState | null>(null);
  useEffect(() => {
    void window.sherpa.getState().then(setS);
    return window.sherpa.onState(setS);
  }, []);
  const item = s && overlayText(s).item;
  if (!item) return null;
  return (
    <div className={`pill ${item.tone}`}>
      <span className="chip">{item.kind}</span>
      <span className="name">{item.name}</span>
      {item.why && <span className="why">· {item.why}</span>}
    </div>
  );
}

/** Equip? marker: next to a copied upgrade, a green arrow with the gain and Yes / No to save it as equipped. */
function Mark() {
  const [s, setS] = useState<ViewState | null>(null);
  useEffect(() => {
    void window.sherpa.getState().then(setS);
    return window.sherpa.onState(setS);
  }, []);
  const v = s?.verdict;
  if (!v?.equipSlot) return null;
  const gain = v.reasons.find((r) => r.startsWith("+"));
  const pct = gain?.match(/\+\s*(\d+(?:\.\d+)?)%/)?.[1];
  return (
    <div className="mark">
      <span className="arrow" title={gain?.replace(/^\+\s*/, "")}>
        ▲{pct ? ` +${pct}%` : ""}
      </span>
      <div className="ask">
        <span className="q">
          Equip? <span className="sub">{v.equipSlot}</span>
        </span>
        <button className="yes" onClick={() => void send({ type: "verdict:equip", at: v.at })}>
          Yes
        </button>
        <button className="no" onClick={() => void send({ type: "mark:close" })}>
          No
        </button>
      </div>
    </div>
  );
}

const VIEWS: Record<string, () => ReactNode> = { "#pill": Pill, "#mark": Mark };
const View = VIEWS[location.hash] ?? Overlay;
createRoot(document.getElementById("root")!).render(<View />);
