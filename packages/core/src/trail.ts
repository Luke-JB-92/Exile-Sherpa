// The guide's passive path as a trail: which steps are taken, which is next, and a small map around it.

/** A tree node for the map: position, kind (0 small, 1 notable, 2 keystone, 3 jewel socket, 4 class start), name. */
export interface TreeNode {
  x: number;
  y: number;
  kind: number;
  name: string;
}

/** 0 other, 1 taken, 2 on the guide path later, 3 to take: from the next step up to the focused one, 4 taken but not on the guide's path (refund). */
export type TrailState = 0 | 1 | 2 | 3 | 4;

export interface Trail {
  /** The guide's tree steps in allocation order. */
  steps: { name: string; kind: number; done: boolean }[];
  /** Index of the first step not taken; -1 when the whole path is taken. */
  next: number;
  /** The step the map is framed on: a later step the user picked, else the next one. */
  focus: number;
  /** Taken tree nodes the guide doesn't use. */
  offPath: number;
  /** Their names, notables first, repeats as "Attribute ×4": what to refund. */
  refund: string[];
  /**
   * The tree around the focused step (tree units; y grows downward). `box` must be in view; nodes reach
   * a box-size further on each side, so a wide or tall frame can fill itself.
   */
  map?: {
    box: [number, number, number, number];
    focus: number;
    nodes: { id: number; x: number; y: number; kind: number; name: string; state: TrailState }[];
    edges: [number, number, TrailState][];
  };
}

/** How many upcoming steps the map keeps in view, and the margin around them (tree units). */
const AHEAD = 4;
const PAD = 700;
const MIN_W = 2400;
const MIN_H = 1500;

export function passiveTrail(
  steps: { name: string; node?: number }[],
  taken: Iterable<number>,
  node: (id: number) => TreeNode | undefined,
  edges: [number, number][],
  focusStep?: number,
): Trail {
  const have = new Set(taken);
  const guide = new Set(steps.map((s) => s.node).filter((n): n is number => n !== undefined));
  const list = steps.map((s) => {
    const n = s.node !== undefined ? node(s.node) : undefined;
    return { name: n?.name || s.name, kind: n?.kind ?? 0, done: s.node !== undefined && have.has(s.node) };
  });
  const next = list.findIndex((s) => !s.done);
  // Ascendancy nodes and class starts are not in the map: node() is undefined or kind 4.
  const off = [...have].filter((id) => !guide.has(id) && (node(id)?.kind ?? 4) !== 4);
  const counts = new Map<string, number>();
  for (const n of off.map((id) => node(id)!).sort((a, b) => b.kind - a.kind)) counts.set(n.name, (counts.get(n.name) ?? 0) + 1);
  const refund = [...counts].map(([name, k]) => (k > 1 ? `${name} ×${k}` : name));
  const offPath = off.length;
  // A picked step counts while it is still ahead; once taken, the map follows the next step again.
  const f = next >= 0 && focusStep !== undefined && focusStep > next && focusStep < steps.length ? focusStep : next;
  const trail: Trail = { steps: list, next, focus: f, offPath, refund };
  const offSet = new Set(off);

  const focusId = f >= 0 ? steps[f].node : undefined;
  if (focusId === undefined || !node(focusId)) return trail;
  // Frame the focused node, the few after it and the step before it, but only those close by:
  // when the guide jumps across the tree, a far step would zoom the map out until nothing is readable.
  const fn = node(focusId)!;
  const near = (n: TreeNode) => Math.abs(n.x - fn.x) <= MIN_W / 2 && Math.abs(n.y - fn.y) <= MIN_H / 2;
  const focus = [steps[f - 1]?.node, ...steps.slice(f, f + 1 + AHEAD).map((s) => s.node)]
    .map((id) => (id === undefined ? undefined : node(id)))
    .filter((n): n is TreeNode => !!n && (n === fn || near(n)));
  let x0 = Math.min(...focus.map((n) => n.x)) - PAD;
  let x1 = Math.max(...focus.map((n) => n.x)) + PAD;
  let y0 = Math.min(...focus.map((n) => n.y)) - PAD;
  let y1 = Math.max(...focus.map((n) => n.y)) + PAD;
  if (x1 - x0 < MIN_W) [x0, x1] = [(x0 + x1 - MIN_W) / 2, (x0 + x1 + MIN_W) / 2];
  if (y1 - y0 < MIN_H) [y0, y1] = [(y0 + y1 - MIN_H) / 2, (y0 + y1 + MIN_H) / 2];

  const todo = new Set(steps.slice(next, f + 1).map((s) => s.node));
  const state = (id: number): TrailState => (offSet.has(id) ? 4 : have.has(id) ? 1 : todo.has(id) ? 3 : guide.has(id) ? 2 : 0);
  const [cw, ch] = [x1 - x0, y1 - y0];
  const inBox = (n: TreeNode) => n.x >= x0 - cw && n.x <= x1 + cw && n.y >= y0 - ch && n.y <= y1 + ch;
  const nodes: NonNullable<Trail["map"]>["nodes"] = [];
  const ids = new Set<number>();
  // Links that leave the box keep their far end, so paths don't stop at the edge.
  const mapEdges: [number, number, TrailState][] = [];
  for (const [a, b] of edges) {
    const na = node(a);
    const nb = node(b);
    if (!na || !nb || (!inBox(na) && !inBox(nb))) continue;
    const sa = state(a);
    const sb = state(b);
    // A link is taken when both ends are (refund when one of them is), to take when it leads to a step up to the focus, else on the path when both ends are.
    const [a1, b1] = [sa === 4 ? 1 : sa, sb === 4 ? 1 : sb];
    const s: TrailState = a1 === 1 && b1 === 1 ? (sa === 4 || sb === 4 ? 4 : 1) : a1 && b1 ? (a1 === 3 || b1 === 3 ? 3 : 2) : 0;
    mapEdges.push([a, b, s]);
    ids.add(a).add(b);
  }
  for (const id of ids) {
    const n = node(id)!;
    nodes.push({ id, x: n.x, y: n.y, kind: n.kind, name: n.name, state: state(id) });
  }
  trail.map = { box: [Math.round(x0), Math.round(y0), Math.round(cw), Math.round(ch)], focus: focusId, nodes, edges: mapEdges };
  return trail;
}
