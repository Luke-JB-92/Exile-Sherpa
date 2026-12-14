import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/marcellus/latin-400.css";
import "./overlay.css";
import type { SherpaCommand, ViewState } from "../shared/types";
import { overlayText } from "./overlayText";
import { hudShape } from "./hudShape";
import logoUrl from "../../branding/logo.svg";

const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

function Overlay() {
  const [s, setS] = useState<ViewState | null>(null);
  const drag = useRef<{ sx: number; sy: number; wx: number; wy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => {
    void window.sherpa.getState().then(setS);
    return window.sherpa.onState(setS);
  }, []);
  if (!s) return null;
  const t = overlayText(s);
  const o = s.settings.overlay;
  // Only the grip and the text buttons take the mouse; everything else passes through to the game.
  const hot = {
    onPointerEnter: () => !drag.current && void send({ type: "overlay:hover", over: true }),
    onPointerLeave: () => !drag.current && void send({ type: "overlay:hover", over: false }),
  };
  const toggleCard = () => send({ type: "settings:update", settings: { overlay: { ...o, card: !o.card } } });
  const grip = (
    <span
      className="grip"
      title="Drag to move"
      {...hot}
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
  );
  const logo = <img src={logoUrl} alt="" width={16} height={16} />;
  const badges = (
    <>
      {s.gearCheck.active && <span className="gc">GEAR CHECK</span>}
      {t.gaps && <span className="gaps">{t.gaps}</span>}
    </>
  );
  const gearRow = t.rows.find((r) => r.label === "GEAR CHECK");

  if (o.dock) {
    const gaps = t.gaps && (
      <span className="dgaps" title="Gear slots that need work">
        <i className="dia red" />
        {t.gaps}
      </span>
    );
    const keys = (k: string) =>
      k
        .replace("CommandOrControl", "Ctrl")
        .split("+")
        .map((x) => <kbd key={x}>{x}</kbd>);
    const shape = hudShape(size.w, size.h, o.card);
    return (
      <div className="dockwrap">
        <div className={`plaque${dragging ? " dragging" : ""}${o.card ? " open" : ""}`} style={{ height: shape.top }}>
          <svg className="frame" width={size.w} height={shape.top} aria-hidden="true">
            <defs>
              <linearGradient id="stone" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#1b1915" />
                <stop offset="1" stopColor="#0d0c0a" />
              </linearGradient>
            </defs>
            <path d={shape.fill} fill="url(#stone)" fillOpacity={0.96} />
            {/* bronze double line: a wide bronze stroke with a dark core */}
            <path d={shape.edge} fill="none" stroke={dragging ? "#c9a45c" : "#6a5634"} strokeWidth={3} strokeLinejoin="round" />
            <path d={shape.edge} fill="none" stroke="#0b0a08" strokeWidth={1} strokeLinejoin="round" />
          </svg>
          <i className="dia cap l" />
          <i className="dia cap r" />
          {o.card ? (
            <>
              <span className="emblem">
                <img src={logoUrl} alt="" width={16} height={16} />
              </span>
              <div className="pmain" style={{ bottom: shape.band }}>
                {t.cols.length > 0 ? (
                  <div className="dcols" style={{ gridTemplateColumns: `repeat(${t.cols.length}, minmax(0, 1fr))` }}>
                    {t.cols.map((c) => (
                      <div key={c.label} className="dcol">
                        <span className="dlabel">{c.label}</span>
                        <span className={`dt ${c.tone ?? ""}`} title={c.text}>
                          {c.text}
                        </span>
                        {c.sub && (
                          <span className="dsub" title={c.sub}>
                            {c.sub}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="dempty">{t.next}</div>
                )}
                {gearRow && (
                  <div className="dgc">
                    <i className="dia" />
                    {gearRow.text} · {gearRow.more}
                  </div>
                )}
              </div>
              <div className="pfoot" style={{ height: shape.band, left: shape.footLeft, right: shape.footRight }}>
                {grip}
                {t.who && <span>{t.who}</span>}
                {gaps}
                <span className="dkeys">{keys(s.settings.cardHotkey)}</span>
                <button className="fold" title="Show one line only" {...hot} onClick={toggleCard}>
                  Less
                </button>
              </div>
            </>
          ) : (
            <div className="dline" style={{ bottom: shape.band }}>
              {grip}
              <img src={logoUrl} alt="" width={16} height={16} />
              {s.gearCheck.active && <span className="dgcw">Gear check</span>}
              {gaps}
              <button className="next" title="Show more" {...hot} onClick={toggleCard}>
                {t.next}
              </button>
              {t.last && (
                <span className="dlast" title={t.last.text}>
                  <span className={t.last.tone}>{t.last.text.split(" · ")[0]}</span> {t.last.text.split(" · ").slice(1).join(" · ")}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ov">
      <div className={`pill${dragging ? " dragging" : ""}`} title={t.next}>
        {grip}
        {logo}
        {badges}
        <button className="next" title={o.card ? "Hide the card" : "Show the card"} {...hot} onClick={toggleCard}>
          {t.next}
        </button>
      </div>
      {o.card && (t.rows.length > 0 || s.gearCheck.active) && (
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
