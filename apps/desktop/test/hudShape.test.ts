import { describe, expect, it } from "vitest";
import { hudShape } from "../src/renderer/hudShape";

describe("hudShape", () => {
  // window on a 1440 px tall screen: 0.3 * 1440 = 432 px tall, flush between the statues
  const w = 2560 - 706 - 704;
  it("open: reaches the panels' top line, footer clears the clock ledge and the statue base", () => {
    const s = hudShape(w, 432, true);
    expect(s.top).toBeCloseTo(151.5, 0);
    expect(s.band).toBeCloseTo(28.2, 0);
    expect(s.footLeft).toBeCloseTo(143.4, 0);
    expect(s.footRight).toBeCloseTo(69.1, 0);
    expect(s.edge.startsWith("M 143.4 151.5")).toBe(true); // starts on the XP bar
    expect(s.edge.endsWith(`${w - 69.1} 151.5`)).toBe(true); // ends on the XP bar
    expect(s.fill.endsWith(" Z")).toBe(true);
  });
  it("closed: one row above the clock ledge", () => {
    expect(hudShape(w, 432, false).top).toBeCloseTo(64.8, 0);
  });
});
