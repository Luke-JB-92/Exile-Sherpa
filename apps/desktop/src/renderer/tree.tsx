import { useEffect, useRef, useState } from "react";
import "./tree-map.css";
import type { SherpaCommand, ViewState } from "../shared/types";

const send = (cmd: SherpaCommand) => window.sherpa.send(cmd);

type Trail = NonNullable<ViewState["trail"]>;
const KIND = ["small", "notable", "keystone", "jewel", "start"];
// Node radius in tree units by kind (small, notable, keystone, jewel socket, class start).
const R = [38, 62, 84, 52, 70];

/**
 * The tree around the focused step: taken white, the guide's path gold, steps to take filled gold, the focused one
 * ringed. The view fills its frame at any aspect; labels that would overlap a more important one are left out.
 */
export function TreeMap({ map, small }: { map: NonNullable<Trail["map"]>; small?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState<[number, number]>([640, 400]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => el.clientWidth && el.clientHeight && setPx([el.clientWidth, el.clientHeight]));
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
  const fs = small ? 11 : 12;
  // Labels: the focused node first, then steps to take, then notables and keystones nearest the focus.
  const d = (n: { x: number; y: number }) => (focus ? Math.hypot(n.x - focus.x, n.y - focus.y) : 0);
  const want = map.nodes
    .filter((n) => n.id === map.focus || ((n.kind === 1 || n.kind === 2) && n.name))
    .filter((n) => n.x > vx && n.x < vx + vw && n.y > vy && n.y < vy + vh)
    .sort((a, b) => (b.id === map.focus ? 1 : 0) - (a.id === map.focus ? 1 : 0) || (b.state === 3 ? 1 : 0) - (a.state === 3 ? 1 : 0) || d(a) - d(b));
  // The focused node and its ring stay clear of other labels.
  const fr = focus ? R[focus.kind] + 10 * unit : 0;
  const placed: [number, number, number, number][] = focus ? [[focus.x - fr, focus.y - fr, 2 * fr, 2 * fr]] : [];
  const labels = want.filter((n) => {
    const size = (n.id === map.focus ? fs + 2 : fs) * unit;
    const w = n.name.length * size * 0.56;
    const r: [number, number, number, number] = [n.x - w / 2, n.y + R[n.kind] + 2 * unit, w, size * 1.25];
    if (r[0] < vx || r[0] + r[2] > vx + vw || r[1] + r[3] > vy + vh) return false; // cut off at the edge
    if (placed.slice(n.id === map.focus ? 1 : 0).some((p) => r[0] < p[0] + p[2] && p[0] < r[0] + r[2] && r[1] < p[1] + p[3] && p[1] < r[1] + r[3])) return false;
    placed.push(r);
    return true;
  });
  return (
    <svg ref={ref} className="tree-map" viewBox={`${vx} ${vy} ${vw} ${vh}`} role="img" aria-label={focus ? `Passive map around ${focus.name}` : "Passive map"}>
      {map.edges.map(([a, b, s]) => {
        const p = at.get(a)!;
        const q = at.get(b)!;
        return <line key={`${a}-${b}`} className={`e s${s}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={(s ? 3 : 2) * unit} strokeDasharray={s === 2 ? `${6 * unit} ${4 * unit}` : undefined} />;
      })}
      {focus && <circle className="halo" cx={focus.x} cy={focus.y} r={R[focus.kind] + 8 * unit} strokeWidth={2 * unit} />}
      {map.nodes.map((n) => (
        <circle key={n.id} className={`n s${n.state} ${KIND[n.kind]}`} cx={n.x} cy={n.y} r={R[n.kind]} strokeWidth={(n.state >= 2 ? 3 : 1.5) * unit}>
          <title>{n.name}</title>
        </circle>
      ))}
      {labels.map((n) => (
        <text key={n.id} className={`lbl s${n.state}${n.id === map.focus ? " focus" : ""}`} x={n.x} y={n.y + R[n.kind] + (2 + fs) * unit} fontSize={(n.id === map.focus ? fs + 2 : fs) * unit} textAnchor="middle">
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
  if (!t) {
    return (
      <section className="panel">
        <h2>Passive trail</h2>
        <p className="muted">Load a Maxroll guide (.build files) on the Guide page. Its allocation order becomes your trail here, and nodes you allocate in game tick themselves off.</p>
      </section>
    );
  }
  const done = t.steps.filter((x) => x.done).length;
  const nextStep = t.steps[t.next];
  const focusStep = t.steps[t.focus];
  const ahead = t.focus - t.next;
  // Click a later step to see the path up to it; click it again (or the next step) to go back.
  const pick = (i: number) => send({ type: "trail:focus", step: i === t.focus || i <= t.next ? undefined : i });
  return (
    <div className="tree-page">
      <section className="panel trail">
        <h2>Passive trail</h2>
        <div className="muted trail-sum">
          {done} / {t.steps.length} taken
          {t.unspent > 0 && <> · <span className="gold">{t.unspent} to spend</span></>}
          {!s.character && " · load your character to tick off taken nodes"}
        </div>
        <ol className="trail-list">
          {t.steps.map((x, i) => (
            <li
              key={i}
              ref={i === t.next ? cur : undefined}
              className={[i === t.next && "next", x.done && "done", i > t.next && i <= t.focus && "todo", i === t.focus && i !== t.next && "picked", i > t.next && "can"].filter(Boolean).join(" ")}
              onClick={i > t.next ? () => pick(i) : undefined}
              title={i > t.next ? (i === t.focus ? "Back to the next step" : "Show the path up to this node") : undefined}
            >
              <i className={`tdot ${KIND[x.kind]}`} />
              <span className="tname">{x.name}</span>
              <span className="muted">{i === t.next ? `next · ${KIND[x.kind]}` : i === t.focus ? `+${ahead}` : x.kind ? KIND[x.kind] : ""}</span>
            </li>
          ))}
        </ol>
        {t.offPath > 0 && (
          <div className="off-path">
            Refund {t.offPath} taken node{t.offPath === 1 ? "" : "s"} not on the guide's path (red on the map), with gold at any time: {t.refund.slice(0, 8).join(", ")}
            {t.refund.length > 8 ? ` and ${t.refund.length - 8} more` : ""}.
          </div>
        )}
      </section>
      <section className="panel tree-side">
        <h2>
          {!focusStep ? "Path complete" : ahead > 0 ? `${focusStep.name} · ${ahead + 1} steps from now` : `Next: ${focusStep.name}`}
          {ahead > 0 && (
            <button className="ghost back" onClick={() => send({ type: "trail:focus" })}>
              Back to next
            </button>
          )}
        </h2>
        {t.map ? (
          <>
            <TreeMap map={t.map} />
            <div className="muted">
              White: taken · bright gold: to take{ahead > 0 ? " up to the ringed node" : " next (ringed)"} · dim gold: the guide's path later{t.offPath ? " · red: taken, not on the guide's path (refund)" : ""}. In game, type <b>{nextStep?.name}</b> into the passive tree's search
              box to light it up.
            </div>
          </>
        ) : (
          <p className="muted">{focusStep ? "This node isn't on the map data." : "Every node of this stage's path is taken."}</p>
        )}
      </section>
    </div>
  );
}
