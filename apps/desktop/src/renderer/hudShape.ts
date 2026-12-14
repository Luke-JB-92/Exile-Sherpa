// The docked bar is the negative of PoE2's bottom HUD: it fills the empty space between the
// column above the clock (kept free: the passive-point and other markers pop up there), the skill
// panel's statue and the XP bar. Traced from Lukas's screenshots (2560x1440); every length is a share
// of the screen height h, since the HUD scales with it. The overlay window is 0.3 h tall, from the
// flask panel's statue to the skill panel's statue, its bottom on the XP bar's top edge.
const r = (n: number) => Math.round(n * 10) / 10;

export interface HudShape {
  /** Bar height in CSS px; the bar sits at the window's bottom. */
  top: number;
  /** Left edge: right of the clock ledge and the marker column. */
  left: number;
  /** Space the statue's base takes at the bottom right. */
  footRight: number;
  /** Rim path: only the left side and the top. The statue, its base and the XP bar are the other edges. */
  rim: string;
  fill: string;
}

export function hudShape(w: number, winH: number, open: boolean): HudShape {
  const h = winH / 0.3;
  const top = (open ? 0.126 : 0.034) * h; // open: level with the panels' top molding; closed: one row
  const left = 0.0996 * h;
  const y = (above: number) => r(top - above); // SVG y from the bar's top
  const T = 2.5; // keeps the 5px rim inside the window
  const rim = `M ${r(left)} ${y(0)} L ${r(left)} ${T} L ${r(w)} ${T}`;
  const fill = [
    rim,
    `L ${r(w)} ${y(0.03 * h)}`, // down the statue
    `C ${r(w - 0.012 * h)} ${y(0.016 * h)} ${r(w - 0.032 * h)} ${y(0.004 * h)} ${r(w - 0.05 * h)} ${y(0)}`, // its base sweeps onto the XP bar
    "Z",
  ].join(" ");
  return { top: r(top), left: r(left), footRight: r(0.05 * h), rim, fill };
}
