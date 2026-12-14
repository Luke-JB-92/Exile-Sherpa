// The docked plaque is the negative of PoE2's bottom HUD: the empty space between the flask
// panel's statue, the clock ledge, the XP bar and the skill panel's statue. Traced from Lukas's
// screenshot (2560x1440); every length is a share of the screen height h, since the HUD scales with it.
// The overlay window is 0.3 h tall, flush with both statues, its bottom on the XP bar.
const r = (n: number) => Math.round(n * 10) / 10;

export interface HudShape {
  /** Plaque height in CSS px; the plaque sits at the window's bottom. */
  top: number;
  /** Height of the strip beside the clock ledge (the footer row lives here). */
  band: number;
  /** Outline without the bottom edge (that edge lies on the XP bar), and the closed fill. */
  edge: string;
  fill: string;
  /** Footer row inset: right of the clock ledge, left of the statue base. */
  footLeft: number;
  footRight: number;
}

export function hudShape(w: number, winH: number, open: boolean): HudShape {
  const h = winH / 0.3;
  const band = 0.0196 * h; // clock ledge top above the XP bar
  const top = (open ? 0.1052 : 0.045) * h; // open: up to the panels' top line; closed: one row above the ledge
  const y = (above: number) => r(top - above); // SVG y from the plaque top
  const L = 1.5; // keep the 3px stroke inside the window
  const R = w - 1.5;
  const edge = [
    `M ${r(0.0996 * h)} ${y(0)}`, // XP bar, right of the clock ledge's curl
    `C ${r(0.096 * h)} ${y(0.012 * h)} ${r(0.092 * h)} ${y(band)} ${r(0.0853 * h)} ${y(band)}`, // curl up onto the ledge
    `L ${r(0.0124 * h)} ${y(band)}`, // along the ledge top
    `Q ${L} ${y(band)} ${L} ${y(band + 0.012 * h)}`, // into the left statue
    `L ${L} ${L}`,
    `L ${r(R)} ${L}`, // top edge, level with the panels
    `L ${r(R)} ${y(0.0231 * h)}`, // down the right statue
    `C ${r(w - 0.012 * h)} ${y(0.014 * h)} ${r(w - 0.03 * h)} ${y(0.004 * h)} ${r(w - 0.048 * h)} ${y(0)}`, // its base sweeps onto the XP bar
  ].join(" ");
  return { top: r(top), band: r(band), edge, fill: `${edge} Z`, footLeft: r(0.0996 * h), footRight: r(0.048 * h) };
}
