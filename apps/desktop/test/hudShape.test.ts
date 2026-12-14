import { describe, expect, it } from "vitest";
import { hudShape } from "../src/renderer/hudShape";

describe("hudShape", () => {
  // window on a 1440 px tall screen: 0.3 * 1440 = 432 px tall, between the statues
  const w = 2560 - 706 - 704;
  it("open: level with the panels' top, left edge clear of the clock and marker column", () => {
    const s = hudShape(w, 432, true);
    expect(s.top).toBeCloseTo(181.4, 0);
    expect(s.left).toBeCloseTo(143.4, 0);
    expect(s.footRight).toBeCloseTo(72, 0);
    expect(s.rim).toBe(`M 143.4 181.4 L 143.4 2.5 L ${w} 2.5`); // only left side and top get a rim
    expect(s.fill.startsWith(s.rim)).toBe(true);
    expect(s.fill).toContain(`${w - 72} 181.4 Z`); // closes along the XP bar
  });
  it("closed: one row tall", () => {
    expect(hudShape(w, 432, false).top).toBeCloseTo(49, 0);
  });
});
