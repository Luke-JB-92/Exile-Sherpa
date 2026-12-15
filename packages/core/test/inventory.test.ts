import { describe, expect, it } from "vitest";
import { addFrame, cellsOf, clickFrames, gridGeometry, occupancy, placeItem, solveFrames, itemMarks, validGrid } from "../src/index.js";

// 12 x 5 grid, 50 px cells: outer corners (1000, 600) and (1600, 850)
const g = { x0: 1000, y0: 600, x1: 1600, y1: 850 };

describe("inventory frames", () => {
  it("grid geometry from the two corner cells", () => {
    expect(gridGeometry(g)).toMatchObject({ cw: 50, ch: 50, left: 1000, top: 600, width: 600, height: 250 });
    expect(validGrid(g)).toBe(true);
    expect(validGrid({ x0: 1600, y0: 850, x1: 1000, y1: 600 })).toBe(false); // corners swapped
  });
  it("places an item around the cursor, inside the grid", () => {
    expect(placeItem(g, { x: 1030, y: 630 }, 1, 1)).toEqual({ col: 0, row: 0, w: 1, h: 1 });
    // a 2x4 bow hovered near its middle at cells 3-4, rows 1-4
    expect(placeItem(g, { x: 1195, y: 760 }, 2, 4)).toEqual({ col: 3, row: 1, w: 2, h: 4 });
    // hovered near the bottom edge: still fits
    expect(placeItem(g, { x: 1590, y: 840 }, 2, 4)).toEqual({ col: 10, row: 1, w: 2, h: 4 });
    expect(placeItem(g, { x: 990, y: 700 }, 1, 1)).toBeUndefined(); // left of the grid
  });
  it("a new frame replaces the frames it overlaps", () => {
    const a = { col: 0, row: 0, w: 1, h: 1, tone: "green", label: "a" };
    const b = { col: 1, row: 0, w: 1, h: 1, tone: "yellow", label: "b" };
    const c = { col: 0, row: 0, w: 2, h: 2, tone: "salvage", label: "c" };
    expect(addFrame(addFrame([a], b), c)).toEqual([c]);
    expect(addFrame([a], b)).toEqual([a, b]);
    // the same item (same key) copied in another spot: it was moved, the old frame goes
    const moved = { ...b, col: 5, key: "k" };
    expect(addFrame([a, { ...b, key: "k" }], moved)).toEqual([a, moved]);
  });

  const full = (...spots: { col: number; row: number; w: number; h: number }[]) => {
    const o = Array(60).fill(false);
    spots.forEach((f) => cellsOf(f).forEach((i) => (o[i] = true)));
    return o;
  };
  it("with a picture, a tall item hovered low still lands on its full cells", () => {
    // 2x4 staff on rows 0-3, cursor in row 3: the guess alone says rows 1-4
    const p = { x: 1040, y: 790 };
    expect(placeItem(g, p, 2, 4)).toMatchObject({ row: 1 });
    expect(placeItem(g, p, 2, 4, { occupied: full({ col: 0, row: 0, w: 2, h: 4 }) })).toMatchObject({ col: 0, row: 0 });
  });
  it("two tall items side by side: the cursor cell's background colour says which spot", () => {
    // green staff on cols 0-1, red staff on cols 2-3, rows 0-3; cursor in col 2 (red), nearer cols 1-2
    const occupied = full({ col: 0, row: 0, w: 4, h: 4 });
    const tints = Array.from({ length: 60 }, (_, i) => (i % 12 < 2 ? [20, 90, 20] : i % 12 < 4 ? [90, 15, 15] : [20, 20, 20]));
    expect(placeItem(g, { x: 1110, y: 700 }, 2, 4, { occupied })).toMatchObject({ col: 1 });
    expect(placeItem(g, { x: 1110, y: 700 }, 2, 4, { occupied, tints })).toMatchObject({ col: 2 });
  });
  it("clicks: pick up, put down, swap, Ctrl+click out, drop outside", () => {
    const staff = { col: 0, row: 0, w: 2, h: 4, tone: "green", label: "staff" };
    const ring = { col: 5, row: 0, w: 1, h: 1, tone: "yellow", label: "ring" };
    let s = clickFrames({ frames: [staff, ring] }, g, { x: 1030, y: 630 }, false); // pick up the staff
    expect(s.held).toBe(staff);
    expect(s.frames).toEqual([ring]);
    s = clickFrames(s, g, { x: 1400, y: 700 }, false); // put it down around cols 7-8
    expect(s.held).toBeUndefined();
    expect(s.frames[1]).toMatchObject({ label: "staff", col: 7, row: 0 });
    s = clickFrames(s, g, { x: 1275, y: 625 }, false); // pick up the ring
    s = clickFrames(s, g, { x: 1425, y: 700 }, false); // drop it on the staff: they swap
    expect(s.held?.label).toBe("staff");
    expect(s.frames.map((f) => f.label)).toEqual(["ring"]);
    s = clickFrames(s, g, { x: 500, y: 500 }, false); // put the staff outside the inventory
    expect(s.held).toBeUndefined();
    s = clickFrames(s, g, { x: 1425, y: 700 }, true); // Ctrl+click the ring: moved out
    expect(s.frames).toEqual([]);
  });
  it("cell picture: empty cells look alike, items do not", () => {
    const empty = Array(12).fill(40);
    const prints = Array.from({ length: 60 }, (_, i) => (i === 0 || i === 13 ? Array(12).fill(120) : empty.map((v, k) => v + (k % 3))));
    const r = occupancy(prints);
    expect(r.occupied.flatMap((o, i) => (o ? [i] : []))).toEqual([0, 13]);
    // a full inventory: no empty look in the picture, the learned one is used
    const fullBag = Array.from({ length: 60 }, (_, i) => Array(12).fill(i < 8 ? 200 : 100 + i)); // 8 alike cells of one item
    expect(occupancy(fullBag, r.template).occupied.every(Boolean)).toBe(true);
  });
  it("after a picture, frames on empty cells go and a shifted frame moves to its full spot", () => {
    const staff = { col: 0, row: 1, w: 2, h: 4, tone: "green", label: "staff", ac: 0.5, ar: 3.5 };
    const gone = { col: 6, row: 0, w: 1, h: 1, tone: "yellow", label: "sold", ac: 6.5, ar: 0.5 };
    expect(solveFrames([staff, gone], { occupied: full({ col: 0, row: 0, w: 2, h: 4 }) })).toEqual([{ ...staff, row: 0 }]);
  });
  it("two alike 2x2 gloves stacked in a full 2x4 column: placed together, they fit only one way", () => {
    const occupied = full({ col: 10, row: 1, w: 2, h: 4 });
    // both copied with the cursor near the middle of the column, where either spot would do on its own
    const a = { col: 10, row: 2, w: 2, h: 2, tone: "salvage", label: "upper", ac: 10.5, ar: 2.4 };
    const b = { col: 10, row: 2, w: 2, h: 2, tone: "salvage", label: "lower", ac: 10.5, ar: 3.2 };
    expect(solveFrames([a, b], { occupied }).map((f) => [f.label, f.row])).toEqual([["upper", 1], ["lower", 3]]);
  });
  it("one mark per unchecked item: cells grouped by neighbours with the same background", () => {
    const cells = [...cellsOf({ col: 0, row: 0, w: 2, h: 4 }), ...cellsOf({ col: 2, row: 0, w: 2, h: 4 }), 59];
    const tints = Array.from({ length: 60 }, (_, i) => (i % 12 < 2 ? [4, 31, 4] : [45, 3, 4]));
    expect(itemMarks(cells, tints)).toHaveLength(3); // green staff, red staff, the 1x1 in the corner
    expect(itemMarks(cells)).toHaveLength(2); // without colours the two staves are one group
  });
});
