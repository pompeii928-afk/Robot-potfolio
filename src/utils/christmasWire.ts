export const WIRE_VIEWBOX_W = 1200;
export const WIRE_HEIGHT_PX = 32;

// 4 continuous visible scalloped quadratic Bezier swags across the viewport width
// Peaks at y = 5, control points at y = 30 => troughs at y = 17.5 (all inside 32px height)
export const WIRE_PATH_D =
  'M0,5 Q150,30 300,5 Q450,30 600,5 Q750,30 900,5 Q1050,30 1200,5';

/**
 * Returns the exact SVG Y pixel coordinate (0 = top of viewport) of the fairy-light cable
 * at horizontal viewport coordinate `xPx`. Used by both the bulb sockets and 3D Santa's hands.
 */
export function getWireYSvg(xPx: number, vpW: number): number {
  const safeW = Math.max(1, vpW);
  const clamped = Math.max(0, Math.min(safeW, xPx));
  const viewX = (clamped / safeW) * WIRE_VIEWBOX_W;
  const segX = viewX % 300;
  const t = segX / 300;
  // Quadratic Bezier: (1-t)^2 * 5 + 2(1-t)t * 30 + t^2 * 5 = 5 + 50 * t * (1 - t)
  return 5 + 50 * t * (1 - t);
}
