import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./tree-map.css";
import { rays } from "./art";
import type { SherpaCommand, ViewState } from "../shared/types";

const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

type Trail = NonNullable<ViewState["trail"]>;
const KIND = ["", "notable", "keystone", "jewel", "start"];
// Node radius in tree units by kind (small, notable, keystone, jewel socket, class start).
const R = [38, 62, 84, 52, 70];
// Line widths in CSS pixels by state (off the path, taken, later, to take, refund).
const EDGE = [1.7, 3.5, 2.4, 2.8, 2.8];
const NODE = [1.4, 1.4, 2.4, 2.8, 1.4];

/**
 * The tree around the focused step, as an engraved chart: taken nodes solid gold, the focused one a sun, the guide's
 * path later as rings. The view fills its frame at any aspect; labels that would overlap a more important one are left out.
 */
export function TreeMap({ map, small }: { map: NonNullable<Trail["map"]>; small?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState<[number, number]>([640, 400]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => void (el.clientWidth && el.clientHeight && setPx([el.clientWidth, el.clientHeight]));
    measure(); // a covered window gets no observer call until it is drawn
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Fit the box ("meet"), then widen the view to the frame's own shape around the box's centre.
  const [bx, by, bw, bh] = map.box;
  const unit = Math.max(bw / px[0], bh / px[1]); // tree units per CSS pixel: lines and labels keep a screen size
  const vw = px[0] * unit;
  const vh = px[1] * unit;
  const vx = bx + bw / 2 - vw / 2;
  const vy = by + bh / 2 - vh / 2;
  const at = new Map(map.nodes.map((n) => [n.id, n]));
  const focus = at.get(map.focus);
  const size = (n: { id: number }) => (n.id === map.focus ? (small ? 16 : 18.7) : small ? 12.5 : 14.5) * unit;
  const below = (n: { id: number; kind: number }) => (n.id === map.focus ? Math.max(R[n.kind], 50) + 52 : R[n.kind] + 4 * unit);
  // Labels: the focused node first, then steps to take, then notables and keystones nearest the focus.
  const d = (n: { x: number; y: number }) => (focus ? Math.hypot(n.x - focus.x, n.y - focus.y) : 0);
  const want = map.nodes
    .filter((n) => n.id === map.focus || ((n.kind === 1 || n.kind === 2) && n.name))
    .filter((n) => n.x > vx && n.x < vx + vw && n.y > vy && n.y < vy + vh)
    .sort((a, b) => (b.id === map.focus ? 1 : 0) - (a.id === map.focus ? 1 : 0) || (b.state === 3 ? 1 : 0) - (a.state === 3 ? 1 : 0) || d(a) - d(b));
  // The focused node and its ring stay clear of other labels.
  const fr = focus ? Math.max(R[focus.kind], 50) + 50 : 0;
  const placed: [number, number, number, number][] = focus ? [[focus.x - fr, focus.y - fr, 2 * fr, 2 * fr]] : [];
  const labels = want.filter((n) => {
    const w = n.name.length * size(n) * 0.5;
    const r: [number, number, number, number] = [n.x - w / 2, n.y + below(n), w, size(n) * 1.25];
    if (r[0] < vx || r[0] + r[2] > vx + vw || r[1] + r[3] > vy + vh) return false; // cut off at the edge
    if (placed.slice(n.id === map.focus ? 1 : 0).some((p) => r[0] < p[0] + p[2] && p[0] < r[0] + r[2] && r[1] < p[1] + p[3] && p[1] < r[1] + r[3])) return false;
    placed.push(r);
    return true;
  });
  const fr2 = focus ? Math.max(R[focus.kind], 50) : 0;
  return (
    <svg ref={ref} className="tree-map" viewBox={`${vx} ${vy} ${vw} ${vh}`} role="img" aria-label={focus ? `Passive map around ${focus.name}` : "Passive map"}>
      {focus && (
        <g className="rings" strokeWidth={unit}>
          {[300, 620, 636, 1120].map((r) => (
            <circle key={r} cx={focus.x} cy={focus.y} r={r} />
          ))}
          <path d={rays(focus.x, focus.y, 180, 636, 664, 648, 5)} />
        </g>
      )}
      {map.edges.map(([a, b, s]) => {
        const p = at.get(a)!;
        const q = at.get(b)!;
        return <line key={`${a}-${b}`} className={`e s${s}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={EDGE[s] * unit} strokeDasharray={s === 2 ? `${8 * unit} ${5.5 * unit}` : undefined} />;
      })}
      {focus && <path className="ray" d={rays(focus.x, focus.y, 24, fr2 + 16, fr2 + 50, fr2 + 30)} style={{ strokeWidth: 2 * unit }} />}
      {[...map.nodes].sort((a, b) => (a.state ? 1 : 0) - (b.state ? 1 : 0)).map((n) => {
        const f = n.id === map.focus;
        const r = f ? fr2 : R[n.kind];
        return (
          <g key={n.id} className={`n s${n.state}${f ? " focus" : ""}`}>
            <title>{n.name}</title>
            <circle cx={n.x} cy={n.y} r={r} strokeWidth={(f ? 1.4 : NODE[n.state]) * unit} />
            {n.kind > 0 && <circle className="in" cx={n.x} cy={n.y} r={r * 0.74} strokeWidth={unit} />}
          </g>
        );
      })}
      {labels.map((n) => (
        <text key={n.id} className={`lbl s${n.state}${n.id === map.focus ? " focus" : ""}`} x={n.x} y={n.y + below(n) + 0.8 * size(n)} fontSize={size(n)} textAnchor="middle">
          {n.name}
        </text>
      ))}
    </svg>
  );
}

/** Tree tab: the guide's passive path as a list that ticks itself, and the map around the next (or a picked) step. */
export function TreeTab({ s }: { s: ViewState }) {
  const t = s.trail;
  const cur = useRef<HTMLLIElement>(null);
  // Centre the next step in the list. Only the list scrolls: scrollIntoView also scrolled the page itself,
  // which left other tabs showing an empty, scrolled-away area.
  useEffect(() => {
    const li = cur.current;
    const list = li?.parentElement;
    if (li && list) list.scrollTop = li.offsetTop - list.clientHeight / 2 + li.clientHeight / 2;
  }, [t?.next]);
  if (!t)
    return (
      <section className="card">
        <h2>Passive trail</h2>
        <p className="sub">Load a Maxroll guide (.build files) on the Guide page. Its allocation order becomes your trail here, and nodes you allocate in game tick themselves off.</p>
      </section>
    );
  const done = t.steps.filter((x) => x.done).length;
  const nextStep = t.steps[t.next];
  const focusStep = t.steps[t.focus];
  const ahead = t.focus - t.next;
  // Click a later step to see the path up to it; click it again (or the next step) to go back.
  const pick = (i: number) => void send({ type: "trail:focus", step: i === t.focus || i <= t.next ? undefined : i });
  return (
    <div className="treeg">
      <section className="card">
        <h2>Passive trail</h2>
        <p className="sub">
          {done} of {t.steps.length} taken{t.unspent > 0 && `, ${t.unspent} to spend`}
          {!s.character && ". Load your character to tick off taken nodes"}
        </p>
        <ol className="trail">
          {t.steps.map((x, i) => (
            <li
              key={i}
              ref={i === t.next ? cur : undefined}
              className={[i === t.next ? "next" : x.done && "taken", i > t.next && i <= t.focus && "soon", i === t.focus && i !== t.next && "picked", i > t.next && "can", x.kind && "big"].filter(Boolean).join(" ")}
              onClick={i > t.next ? () => pick(i) : undefined}
              title={i > t.next ? (i === t.focus ? "Back to the next step" : "Show the path up to this node") : undefined}
            >
              <em />
              <span>{x.name}</span>
              <small>{i === t.next ? "next" : i === t.focus ? `${ahead} later` : KIND[x.kind]}</small>
            </li>
          ))}
        </ol>
        {t.offPath > 0 && (
          <p className="note bad">
            Refund {t.offPath} taken node{t.offPath === 1 ? "" : "s"} not on the guide's path (red on the map), with gold at any time: {t.refund.slice(0, 8).join(", ")}
            {t.refund.length > 8 ? ` and ${t.refund.length - 8} more` : ""}.
          </p>
        )}
      </section>
      <section className="card mapc">
        <div className="dh">
          <h2>{!focusStep ? "Path complete" : ahead > 0 ? `${focusStep.name}, ${ahead + 1} steps from now` : `Next: ${focusStep.name}`}</h2>
          {ahead > 0 && (
            <button className="link" onClick={() => void send({ type: "trail:focus" })}>
              Back to the next node
            </button>
          )}
        </div>
        {t.map ? (
          <>
            <TreeMap map={t.map} />
            <p className="note">
              Solid gold: taken. Sun: {ahead > 0 ? "the node you picked" : "take this next"}. Rings: the guide's path later.{t.offPath ? " Red: taken, not on the guide's path." : ""}
              {nextStep && (
                <>
                  {" "}
                  In game, type <b>{nextStep.name}</b> into the passive tree's search box to light it up.
                </>
              )}
            </p>
          </>
        ) : (
          <p className="sub">{focusStep ? "This node isn't on the map data." : "Every node of this stage's path is taken."}</p>
        )}
      </section>
    </div>
  );
}
