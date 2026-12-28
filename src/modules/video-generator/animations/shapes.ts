import { Easing, interpolate } from 'remotion';

/**
 * Computes SVG stroke-dashoffset draw progress (0..1) for lines, arrows, borders, and diagrams.
 */
export function getStrokeDrawProgress(
  frame: number,
  delay: number,
  duration: number
): number {
  return interpolate(frame - delay, [0, Math.max(1, duration)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
}

/**
 * Computes normalized polygon vertex points string for an N-sided regular SVG polygon.
 */
export function buildPolygonPoints(width: number, height: number, sides: number): string {
  const safeSides = Math.max(3, Math.min(12, Math.round(sides)));
  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.max(4, width / 2 - 4);
  const ry = Math.max(4, height / 2 - 4);
  const pts: string[] = [];

  for (let i = 0; i < safeSides; i++) {
    const angle = (Math.PI * 2 * i) / safeSides - Math.PI / 2;
    const x = cx + rx * Math.cos(angle);
    const y = cy + ry * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}
