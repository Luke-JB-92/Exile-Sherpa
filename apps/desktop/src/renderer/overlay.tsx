import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "./overlay.css";
import type { SherpaCommand, ViewState } from "../shared/types";
import { FRESH_MS, keyLabel, overlayText } from "./overlayText";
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
  // Re-render when a fresh verdict stops leading the card.
  const [, tick] = useState(0);
  const at = s?.verdict?.at;
  useEffect(() => {
    if (!at) return;
    const left = at + FRESH_MS - Date.now();
    if (left <= 0) return;
    const id = setTimeout(() => tick((n) => n + 1), left + 50);
    return () => clearTimeout(id);
  }, [at]);
  if (!s) return null;
  const t = overlayText(s);
  const o = s.settings.overlay;
  // Only the grip, the handle and the buttons take the mouse; everything else passes through to the game.
  const hot = {
    onPointerEnter: () => !busy && void send({ type: "overlay:hover", over: true }),
    onPointerLeave: () => !busy && void send({ type: "overlay:hover", over: false }),
  };
  const toggle = () => send({ type: "settings:update", settings: { overlay: { ...o, card: !o.card } } });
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
            <span className="who">{t.who || "Exile Sherpa"}</span>
            {gaps}
            <span className="spacer" />
            {keys(s.settings.cardHotkey)}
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
            {t.item && (
              <span className="last" title={`${t.item.kind} · ${t.item.name}`}>
                <span className={t.item.tone}>{t.item.kind}</span> {t.item.name}
              </span>
            )}
          </>
        )}
        {!o.card && handle}
      </div>
      {o.card && (
        <div className="body">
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
          {t.item?.fresh && (
            <div className={`band ${t.item.tone}`}>
              <div className="one">
                <span className="chip">{t.item.kind}</span>
                <span className="name" title={t.item.name}>
                  {t.item.name}
                </span>
              </div>
              {t.item.why && <div className="sub" title={t.item.why}>{t.item.why}</div>}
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
          {!t.rows.length && !t.item && <div className="row empty">{t.next}</div>}
          {t.item && !t.item.fresh && (
            <div className="row">
              <span className="label">Last</span>
              <div className="cell text" title={`${t.item.kind} · ${t.item.name}`}>
                <span className={t.item.tone}>{t.item.kind}</span> {t.item.name}
              </div>
            </div>
          )}
          {handle}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Overlay />);
