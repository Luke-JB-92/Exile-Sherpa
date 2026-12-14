// Where the docked overlay goes: the empty strip between PoE2's flask panel and skill bar,
// just above the XP bar. PoE2's HUD scales with screen height, so everything is a share of it.
// Measured on 2560x1440 (UI scale 100%): the strip starts 0.49 H from the left and 0.495 H from
// the right edge; the clock under it ends 0.036 H above the bottom, the panels' top line is 0.121 H up.
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function dockBounds(screen: Rect, saved?: { x: number; y: number }): Rect {
  const H = screen.height;
  const left = Math.round(0.49 * H); // flush with the panels: the frame reads as the bar between them
  const right = Math.round(0.495 * H);
  let width = screen.width - left - right;
  let x = screen.x + left;
  if (width < 320) {
    // portrait or very narrow screen: no HUD gap to fit, so centre a fixed width
    width = Math.min(screen.width, 600);
    x = screen.x + Math.round((screen.width - width) / 2);
  }
  const height = Math.round(0.3 * H); // content sits at the bottom and grows upward; the rest is transparent
  const y = screen.y + screen.height - Math.round(0.04 * H) - height;
  const p = saved ?? { x, y };
  return {
    width,
    height,
    x: Math.min(Math.max(p.x, screen.x), screen.x + screen.width - width),
    y: Math.min(Math.max(p.y, screen.y + 40 - height), screen.y + screen.height - height),
  };
}
