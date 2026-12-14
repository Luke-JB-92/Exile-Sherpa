import { describe, expect, it } from "vitest";
import { addFrame, gridGeometry, placeItem, validGrid } from "../src/index.js";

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
});
