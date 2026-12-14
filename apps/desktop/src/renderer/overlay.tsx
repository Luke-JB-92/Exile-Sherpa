import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/marcellus/latin-400.css";
import "./overlay.css";
import type { SherpaCommand, ViewState } from "../shared/types";
import { keyLabel, overlayText } from "./overlayText";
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
    <div className={`panel${busy ? " busy" : ""}${o.card ? " open" : ""}`}>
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
            {gaps}
            <button className="next" title="Show more" {...hot} onClick={toggle}>
              {t.next}
            </button>
            {t.last && (
              <span className="last" title={t.last.text}>
                <span className={t.last.tone}>{t.last.text.split(" · ")[0]}</span> {t.last.text.split(" · ").slice(1).join(" · ")}
              </span>
            )}
          </>
        )}
        {!o.card && handle}
      </div>
      {o.card && (
        <div className="body">
          {t.notice && (
            <div className="gc">
              <i className="dia" />
              <span>
                {t.notice.title}: {t.notice.text} · {t.notice.more}
              </span>
            </div>
          )}
          {t.cols.length > 0 ? (
            <div className="cols">
              {t.cols.map((c) => (
                <div key={c.label} className="col">
                  <span className="label">{c.label}</span>
                  <span className={`text ${c.tone ?? ""}`} title={c.text}>
                    {c.text}
                  </span>
                  {c.sub && (
                    <span className="sub" title={c.sub}>
                      {c.sub}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">{t.next}</div>
          )}
          {handle}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Overlay />);
