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
export function placeItem(g: InvGrid, p: { x: number; y: number }, w: number, h: number) {
  const { cw, ch, left, top } = gridGeometry(g);
  const fx = (p.x - left) / cw;
  const fy = (p.y - top) / ch;
  if (fx < 0 || fy < 0 || fx >= INV_COLS || fy >= INV_ROWS) return undefined;
  const clamp = (v: number, hi: number) => Math.min(Math.max(v, 0), hi);
  const col = clamp(Math.round(fx - w / 2), INV_COLS - w);
  const row = clamp(Math.round(fy - h / 2), INV_ROWS - h);
  return { col, row, w, h };
}

/** Adds a frame; frames it overlaps are gone (that space now holds the new item), and so is the same item's old frame. */
export function addFrame(frames: InvFrame[], f: InvFrame): InvFrame[] {
  const hit = (a: InvFrame) => a.col < f.col + f.w && f.col < a.col + a.w && a.row < f.row + f.h && f.row < a.row + a.h;
  return [...frames.filter((a) => !hit(a) && !(f.key && a.key === f.key)), f];
}
