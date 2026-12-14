import { describe, expect, it } from "vitest";
import { dockBounds } from "../src/main/dock";

describe("dockBounds", () => {
  it("fits the HUD gap on 2560x1440, bottom above the clock", () => {
    const b = dockBounds({ x: 0, y: 0, width: 2560, height: 1440 });
    expect(b.x).toBe(706); // just right of the flask panel
    expect(b.x + b.width).toBe(2560 - 713); // just left of the skill bar
    expect(b.y + b.height).toBe(1440 - 58);
  });
  it("scales with height on 1920x1080 and other displays", () => {
    const b = dockBounds({ x: 2560, y: 0, width: 1920, height: 1080 });
    expect(b.x).toBe(2560 + 529);
    expect(b.width).toBe(1920 - 529 - 535);
  });
  it("centres a fixed width on a portrait screen and keeps a saved spot on screen", () => {
    const b = dockBounds({ x: -1440, y: -667, width: 1440, height: 2560 });
    expect(b.width).toBe(600);
    expect(b.x).toBe(-1440 + 420);
    const s = dockBounds({ x: 0, y: 0, width: 2560, height: 1440 }, { x: 5000, y: 5000 });
    expect(s.x + s.width).toBe(2560);
    expect(s.y + s.height).toBe(1440);
  });
});
