import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/marcellus/latin-400.css";
import "./overlay.css";
import type { SherpaCommand, ViewState } from "../shared/types";
import { overlayText } from "./overlayText";
import logoUrl from "../../branding/logo.svg";

const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

function Overlay() {
  const [s, setS] = useState<ViewState | null>(null);
  const drag = useRef<{ sx: number; sy: number; wx: number; wy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    void window.sherpa.getState().then(setS);
    return window.sherpa.onState(setS);
  }, []);
  if (!s) return null;
  const t = overlayText(s);
  const hover = (over: boolean) => !drag.current && void send({ type: "overlay:hover", over });
  return (
    // Only the pill and the card take the mouse; everything else passes through to the game.
    <div className="ov" onPointerEnter={() => hover(true)} onPointerLeave={() => hover(false)}>
      <div className={`pill${dragging ? " dragging" : ""}`} title={t.next}>
        <span
          className="grip"
          title="Drag to move"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { sx: e.screenX, sy: e.screenY, wx: window.screenX, wy: window.screenY };
            setDragging(true);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) void send({ type: "overlay:move", x: d.wx + e.screenX - d.sx, y: d.wy + e.screenY - d.sy });
          }}
          onPointerUp={() => {
            drag.current = null;
            setDragging(false);
            void send({ type: "overlay:moved" });
          }}
        >
          ⋮⋮
        </span>
        <img src={logoUrl} alt="" width={16} height={16} />
        {s.gearCheck.active && <span className="gc">GEAR CHECK</span>}
        {t.gaps && <span className="gaps">{t.gaps}</span>}
        <button
          className="next"
          title={s.settings.overlay.card ? "Hide the card" : "Show the card"}
          onClick={() => send({ type: "settings:update", settings: { overlay: { ...s.settings.overlay, card: !s.settings.overlay.card } } })}
        >
          {t.next}
        </button>
      </div>
      {s.settings.overlay.card && (t.rows.length > 0 || s.gearCheck.active) && (
        <div className="card">
          <div className="card-head">
            <img src={logoUrl} alt="" width={14} height={14} />
            <span>Exile Sherpa</span>
          </div>
          {t.rows.map((r) => (
            <div key={r.label} className="row">
              <span className="label">{r.label}</span>
              <span className={`text ${r.tone ?? ""}`} title={r.text}>
                {r.text}
              </span>
              {r.more && <span className="more">{r.more}</span>}
            </div>
          ))}
          {t.keys && <div className="keys">{t.keys}</div>}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Overlay />);
