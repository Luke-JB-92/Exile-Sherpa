import { describe, expect, it } from "vitest";
import { passiveTrail, type TreeNode } from "../src/trail";

// A line of nodes 1-2-3-4-5, 300 apart, plus 6 hanging off 2 and a far node 9.
const N: Record<number, TreeNode> = {
  1: { x: 0, y: 0, kind: 4, name: "Start" },
  2: { x: 300, y: 0, kind: 0, name: "Attribute" },
  3: { x: 600, y: 0, kind: 1, name: "Bond of the Cat" },
  4: { x: 900, y: 0, kind: 0, name: "Minion Life" },
  5: { x: 1200, y: 0, kind: 0, name: "Minion Damage" },
  6: { x: 300, y: 300, kind: 0, name: "Evasion" },
  9: { x: 20000, y: 20000, kind: 0, name: "Far" },
};
const E: [number, number][] = [[1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [5, 9]];
const steps = [2, 3, 4, 5].map((node) => ({ name: `step ${node}`, node }));

describe("passiveTrail", () => {
  it("ticks taken steps, finds the next one and counts nodes off the path", () => {
    const t = passiveTrail(steps, [1, 2, 6], (id) => N[id], E);
    expect(t.steps.map((s) => s.done)).toEqual([true, false, false, false]);
    expect(t.next).toBe(1);
    expect(t.steps[1]).toMatchObject({ name: "Bond of the Cat", kind: 1 });
    expect(t.offPath).toBe(1); // node 6; the class start doesn't count
    const m = t.map!;
    expect(m.focus).toBe(3);
    expect(m.nodes.find((n) => n.id === 3)?.state).toBe(3);
    expect(m.nodes.find((n) => n.id === 4)?.state).toBe(2);
    // node 6 is taken but not on the guide's path: refund, red on the map, and so is its link
    expect(t.refund).toEqual(["Evasion"]);
    expect(m.nodes.find((n) => n.id === 6)?.state).toBe(4);
    expect(m.edges.find(([a, b]) => a === 2 && b === 6)?.[2]).toBe(4);
    expect(m.edges.find(([a, b]) => a === 1 && b === 2)?.[2]).toBe(1);
    expect(m.edges.find(([a, b]) => a === 2 && b === 3)?.[2]).toBe(3);
    expect(m.edges.find(([a, b]) => a === 4 && b === 5)?.[2]).toBe(2);
    expect(m.box[2]).toBeGreaterThanOrEqual(2400);
    // a link leaving the box keeps its far end; a node with no link into the box is left out
    expect(m.nodes.some((n) => n.id === 9)).toBe(true);
  });
  it("frames a later step the user picks; steps up to it are to take", () => {
    const t = passiveTrail(steps, [1, 2], (id) => N[id], E, 3);
    expect(t.focus).toBe(3);
    expect(t.map!.focus).toBe(5);
    expect([3, 4, 5].map((id) => t.map!.nodes.find((n) => n.id === id)?.state)).toEqual([3, 3, 3]);
    // a picked step that is already taken (or before the next one) falls back to the next step
    expect(passiveTrail(steps, [1, 2], (id) => N[id], E, 0).focus).toBe(1);
  });
  it("keeps the zoom when the step before or after is far away across the tree", () => {
    const far = [{ name: "far before", node: 9 }, { name: "step 3", node: 3 }, { name: "far after", node: 9 }];
    const m = passiveTrail(far, [1, 2, 9], (id) => N[id], E).map!;
    expect(m.focus).toBe(3);
    expect(m.box[2]).toBeLessThanOrEqual(2400 + 1400); // the minimum width plus padding, not 20000 wide
    expect(m.box[3]).toBeLessThanOrEqual(1500 + 1400);
  });

  it("lists refunds notables first, repeats counted", () => {
    const M: Record<number, TreeNode> = { ...N, 7: { x: 300, y: 600, kind: 0, name: "Evasion" }, 8: { x: 600, y: 600, kind: 1, name: "Big One" } };
    expect(passiveTrail(steps, [1, 2, 6, 7, 8], (id) => M[id], E).refund).toEqual(["Big One", "Evasion ×2"]);
  });

  it("has no next step or map when the whole path is taken", () => {
    const t = passiveTrail(steps, [1, 2, 3, 4, 5], (id) => N[id], E);
    expect(t.next).toBe(-1);
    expect(t.map).toBeUndefined();
  });
});
