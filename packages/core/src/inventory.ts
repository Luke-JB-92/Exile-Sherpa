/**
 * Inventory frames without reading the screen: the user marks two corner cells once (cursor position
 * at a key press), and each item copied with Ctrl+C over the grid leaves a frame where it sits.
 */
export const INV_COLS = 12;
export const INV_ROWS = 5;

/** Screen points (DIP) at the outer top-left and bottom-right corners of the inventory grid. */
export interface InvGrid {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface InvFrame {
  col: number;
  row: number;
  w: number;
  h: number;
  /** Verdict colour: green, yellow, blue, salvage. */
  tone: string;
  label: string;
  /** Fingerprint of the item's text: a new frame for the same item replaces its old one (it was moved). */
  key?: string;
  /** Where the cursor was at Ctrl+C or the last put-down, in cells (fractional: 2.7 = 70% into column 2). */
  ac?: number;
  ar?: number;
}

/** Cell size and the grid's outer top-left corner. */
export function gridGeometry(g: InvGrid) {
  // Corners, not cell centres: people point at the grid's corners (Lukas's first try, v0.7.0).
  const cw = (g.x1 - g.x0) / INV_COLS;
  const ch = (g.y1 - g.y0) / INV_ROWS;
  return { cw, ch, left: g.x0, top: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0 };
}

/** A grid needs the second corner right of and below the first, with cells of a sane size. */
export function validGrid(g: InvGrid): boolean {
  const { cw, ch } = gridGeometry(g);
  return cw >= 12 && ch >= 12 && cw < 400 && ch < 400 && cw / ch > 0.5 && cw / ch < 2;
}

/**
 * Where a w x h item sits when the cursor is at p: the placement inside the grid whose centre is
 * nearest the cursor (people hover near an item's middle). Undefined when p is outside the grid.
 */
export function placeItem(g: InvGrid, p: { x: number; y: number }, w: number, h: number, pic?: GridLook) {
  const { cw, ch, left, top } = gridGeometry(g);
  const fx = (p.x - left) / cw;
  const fy = (p.y - top) / ch;
  if (fx < 0 || fy < 0 || fx >= INV_COLS || fy >= INV_ROWS) return undefined;
  return bestSpot(fx, fy, w, h, pic);
}

/** What the last inventory picture showed, plus the frames already placed (to stay off them). */
export interface GridLook {
  occupied?: readonly boolean[];
  /** Background colour of each cell (its corners): items show a red, green or blue background behind the art. */
  tints?: readonly number[][];
  others?: readonly InvFrame[];
}

/**
 * The spot for a w x h item whose cell (fx, fy, in cells) was under the cursor. With a picture: of the
 * spots holding that cell, one whose cells are all full, with the cursor cell's background colour, off other
 * frames, nearest the cursor. Without: the spot whose centre is nearest the cursor.
 */
export function bestSpot(fx: number, fy: number, w: number, h: number, pic?: GridLook) {
  const clamp = (v: number, hi: number) => Math.min(Math.max(v, 0), hi);
  const guess = { col: clamp(Math.round(fx - w / 2), INV_COLS - w), row: clamp(Math.round(fy - h / 2), INV_ROWS - h), w, h };
  const occ = pic?.occupied;
  if (!occ?.length) return guess;
  const cc = Math.floor(fx);
  const cr = Math.floor(fy);
  const tint = pic?.tints?.[cr * INV_COLS + cc];
  const taken = new Set((pic?.others ?? []).flatMap((f) => cellsOf(f)));
  let best: { col: number; row: number; score: number } | undefined;
  for (let c = Math.max(0, cc - w + 1); c <= Math.min(cc, INV_COLS - w); c++)
    for (let r = Math.max(0, cr - h + 1); r <= Math.min(cr, INV_ROWS - h); r++) {
      const cells = cellsOf({ col: c, row: r, w, h });
      if (!cells.every((i) => occ[i])) continue;
      const otherTint = tint ? cells.filter((i) => pic?.tints?.[i] && tintDiff(pic.tints[i], tint) >= TINT_DIFF).length : 0;
      const onOthers = cells.filter((i) => taken.has(i)).length;
      const score = otherTint * 10 + onOthers * 5 + (c + w / 2 - fx) ** 2 + (r + h / 2 - fy) ** 2;
      if (!best || score < best.score) best = { col: c, row: r, score };
    }
  return best ? { col: best.col, row: best.row, w, h } : guess;
}
/** Item backgrounds differ by more than this in one channel (Lukas's red 45/3/4 vs green 4/31/4: 41). */
export const TINT_DIFF = 25;
const tintDiff = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));
/** A cell whose corner colour is this far (0-255, one channel) from an empty cell's holds an item. Empty: 6/6/6; Lukas's green background 4/31/4. */
export const TINT_FULL = 15;

/** Cell index (row * 12 + col) of each cell a spot covers. */
export function cellsOf(f: { col: number; row: number; w: number; h: number }): number[] {
  const out: number[] = [];
  for (let r = f.row; r < f.row + f.h; r++) for (let c = f.col; c < f.col + f.w; c++) out.push(r * INV_COLS + c);
  return out;
}

/** The cell under a screen point, or undefined outside the grid. */
export function cellAt(g: InvGrid, p: { x: number; y: number }): { col: number; row: number } | undefined {
  const { cw, ch, left, top } = gridGeometry(g);
  const col = Math.floor((p.x - left) / cw);
  const row = Math.floor((p.y - top) / ch);
  return col >= 0 && row >= 0 && col < INV_COLS && row < INV_ROWS ? { col, row } : undefined;
}

const covers = (f: InvFrame, cell: { col: number; row: number }) => cell.col >= f.col && cell.col < f.col + f.w && cell.row >= f.row && cell.row < f.row + f.h;

export interface FrameState {
  frames: InvFrame[];
  /** A framed item on the cursor (picked up, not yet put down). */
  held?: InvFrame;
  /** Where the held item came from, to put it back if the inventory closes. */
  heldFrom?: InvFrame;
}

/**
 * Follows a left click while the inventory is open (the game's own item moves; Augury sends nothing).
 * Ctrl+click moves an item out (stash, vendor); a click picks an item up or puts the held one down,
 * swapping with the one item under it; a click outside the grid with an item held puts it elsewhere.
 * shortcut: unframed items picked up are not followed, the next inventory picture corrects that.
 */
export function clickFrames(s: FrameState, g: InvGrid, p: { x: number; y: number }, ctrl: boolean): FrameState {
  const cell = cellAt(g, p);
  if (s.held) {
    if (!cell) return { frames: s.frames }; // put down outside the inventory: gone
    const spot = placeItem(g, p, s.held.w, s.held.h)!;
    const { cw, ch, left, top } = gridGeometry(g);
    const placed = { ...s.held, ...spot, ac: (p.x - left) / cw, ar: (p.y - top) / ch };
    const under = s.frames.filter((f) => cellsOf(f).some((i) => cellsOf(placed).includes(i)));
    if (under.length > 1) return s; // the game refuses: still held
    const frames = [...s.frames.filter((f) => f !== under[0]), placed];
    return under.length ? { frames, held: under[0], heldFrom: under[0] } : { frames };
  }
  const hit = cell && s.frames.find((f) => covers(f, cell));
  if (!hit) return s;
  const frames = s.frames.filter((f) => f !== hit);
  return ctrl ? { frames } : { frames, held: hit, heldFrom: hit };
}

/** Pixels of a picture: 4 bytes per pixel, in BGRA (Electron's toBitmap on Windows) or RGBA order. */
export interface Picture {
  data: Uint8Array;
  width: number;
  height: number;
}

const SAMPLES = 6; // a 6 x 6 grid of averaged spots per cell
/** Colour fingerprint of each cell: SAMPLES x SAMPLES averaged spots from its inner area (skips the cell borders). */
export function cellPrints(pic: Picture, rect: { x: number; y: number; w: number; h: number }): number[][] {
  const cw = rect.w / INV_COLS;
  const ch = rect.h / INV_ROWS;
  const out: number[][] = [];
  for (let r = 0; r < INV_ROWS; r++)
    for (let c = 0; c < INV_COLS; c++) {
      const f: number[] = [];
      for (let sy = 0; sy < SAMPLES; sy++)
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x0 = Math.floor(rect.x + (c + 0.15 + (0.7 * sx) / SAMPLES) * cw);
          const y0 = Math.floor(rect.y + (r + 0.15 + (0.7 * sy) / SAMPLES) * ch);
          const x1 = Math.max(x0 + 1, Math.floor(rect.x + (c + 0.15 + (0.7 * (sx + 1)) / SAMPLES) * cw));
          const y1 = Math.max(y0 + 1, Math.floor(rect.y + (r + 0.15 + (0.7 * (sy + 1)) / SAMPLES) * ch));
          let a = 0, b = 0, d = 0, n = 0;
          for (let y = y0; y < y1; y++)
            for (let x = x0; x < x1; x++) {
              if (x < 0 || y < 0 || x >= pic.width || y >= pic.height) continue;
              const i = (y * pic.width + x) * 4;
              a += pic.data[i];
              b += pic.data[i + 1];
              d += pic.data[i + 2];
              n++;
            }
          f.push(n ? a / n : 0, n ? b / n : 0, n ? d / n : 0);
        }
      out.push(f);
    }
  return out;
}

/** Background colour of each cell: the mean of its 4 corner samples (item art sits mostly in the middle). */
export function cellTints(prints: number[][]): number[][] {
  const at = (p: number[], s: number, k: number) => p[s * 3 + k];
  const corners = [0, SAMPLES - 1, SAMPLES * (SAMPLES - 1), SAMPLES * SAMPLES - 1];
  return prints.map((p) => [0, 1, 2].map((k) => corners.reduce((sum, s) => sum + at(p, s, k), 0) / 4));
}

const dist = (a: readonly number[], b: readonly number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
/** Empty cells all show the same pattern, items do not. Below this mean difference (0-255) a cell counts as empty. */
export const EMPTY_DIFF = 10; // measured on two real screenshots: empty cells 0-6 (6 with frames drawn over), full cells 15+

/**
 * Which cells hold an item. The empty-cell look is learned from the picture itself: the biggest group of
 * cells that look alike (at least 4). With fewer empty cells, the look learned before (template) is used.
 */
export function occupancy(prints: number[][], template?: number[]): { occupied: boolean[]; template?: number[] } {
  let bestGroup: number[] = [];
  for (let i = 0; i < prints.length; i++) {
    const group = prints.map((_, j) => j).filter((j) => dist(prints[i], prints[j]) < EMPTY_DIFF);
    if (group.length > bestGroup.length) bestGroup = group;
  }
  let t = template;
  const look = bestGroup.length >= 4 ? prints[0].map((_, k) => bestGroup.reduce((s, j) => s + prints[j][k], 0) / bestGroup.length) : undefined;
  // A nearly full bag can have 4 alike cells of one big item: once the empty look is known, a group that looks different is not it.
  if (look && (!template || dist(look, template) < EMPTY_DIFF)) t = look;
  if (!t) return { occupied: [] };
  // A dark green or red item background with little art differs only slightly on average, but clearly in its corners.
  const [et] = cellTints([t]);
  const tinted = (p: number[]) => tintDiff(cellTints([p])[0], et) >= TINT_FULL;
  return { occupied: prints.map((p) => dist(p, t!) >= EMPTY_DIFF || tinted(p)), template: t };
}

/**
 * Places all frames together on the last picture: each around the spot the cursor was on at Ctrl+C,
 * on full cells, off the others (two 2x2 gloves stacked in a 2x4 column only fit one way). A few passes
 * let neighbours settle. A frame with no full spot goes (the item left); of two that still overlap, the
 * older goes (its item was replaced).
 */
export function solveFrames(frames: InvFrame[], look: GridLook): InvFrame[] {
  const occ = look.occupied ?? [];
  let cur = frames.slice();
  for (let pass = 0; pass < 4; pass++)
    cur = cur.map((f, k) => {
      if (f.ac === undefined || f.ar === undefined) return f;
      const s = bestSpot(f.ac, f.ar, f.w, f.h, { ...look, others: cur.filter((_, j) => j !== k) });
      return { ...f, col: s.col, row: s.row };
    });
  const kept: InvFrame[] = [];
  for (let k = cur.length - 1; k >= 0; k--) {
    const f = cur[k];
    const cells = cellsOf(f);
    if (!cells.every((i) => occ[i])) continue;
    if (kept.some((o) => cellsOf(o).some((i) => cells.includes(i)))) continue;
    kept.unshift(f);
  }
  return kept;
}

/** Adds a frame; frames it overlaps are gone (that space now holds the new item), and so is the same item's old frame. */
export function addFrame(frames: InvFrame[], f: InvFrame): InvFrame[] {
  const hit = (a: InvFrame) => a.col < f.col + f.w && f.col < a.col + a.w && a.row < f.row + f.h && f.row < a.row + a.h;
  return [...frames.filter((a) => !hit(a) && !(f.key && a.key === f.key)), f];
}

/**
 * One mark per unchecked item: full cells without a frame are grouped with their neighbours of the same
 * background colour (one item); each group gets one mark, on its cell nearest the group's middle.
 * Two touching items with the same background stay one group (shortcut: one mark for both, fine as a hint).
 */
export function itemMarks(cells: readonly number[], tints?: readonly number[][]): number[] {
  const left = new Set(cells);
  const marks: number[] = [];
  for (const start of cells) {
    if (!left.has(start)) continue;
    left.delete(start);
    const group = [start];
    for (let k = 0; k < group.length; k++) {
      const i = group[k];
      const c = i % INV_COLS;
      for (const n of [c > 0 ? i - 1 : -1, c < INV_COLS - 1 ? i + 1 : -1, i - INV_COLS, i + INV_COLS]) {
        if (!left.has(n)) continue;
        if (tints?.[i] && tints[n] && tintDiff(tints[i], tints[n]) >= TINT_DIFF) continue;
        left.delete(n);
        group.push(n);
      }
    }
    const mc = group.reduce((a, i) => a + (i % INV_COLS), 0) / group.length;
    const mr = group.reduce((a, i) => a + Math.floor(i / INV_COLS), 0) / group.length;
    const d = (i: number) => (i % INV_COLS - mc) ** 2 + (Math.floor(i / INV_COLS) - mr) ** 2;
    marks.push(group.reduce((b, i) => (d(i) < d(b) ? i : b)));
  }
  return marks.sort((a, b) => a - b);
}
