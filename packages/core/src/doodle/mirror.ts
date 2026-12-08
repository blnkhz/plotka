import type { Vec2 } from '../geometry/vec2';

/**
 * Drawing with a mirror: each stroke gets its reflection in a line. A stroke whose end touches
 * the line joins its reflection there, so half a shape drawn against the line becomes the whole
 * shape (closed when both ends touch it).
 */

/** The mirror line: through `center`, at `angle` degrees (0 = level, 90 = upright). */
export type MirrorLine = { center: Vec2; angle: number };

/** The point's reflection in the line. */
export function reflect(p: Vec2, m: MirrorLine): Vec2 {
  const a = (m.angle * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const vx = p.x - m.center.x;
  const vy = p.y - m.center.y;
  const t = vx * dx + vy * dy;
  return { x: m.center.x + 2 * t * dx - vx, y: m.center.y + 2 * t * dy - vy };
}

/** The point moved onto the line (the nearest point on it). */
function onLine(p: Vec2, m: MirrorLine): Vec2 {
  const q = reflect(p, m);
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

const distanceToLine = (p: Vec2, m: MirrorLine) => {
  const q = reflect(p, m);
  return Math.hypot(p.x - q.x, p.y - q.y) / 2;
};

/** Whether every point of `b` is within `tol` of a point of `a` (a reflection onto itself). */
function sameLine(a: Vec2[], b: Vec2[], tol: number): boolean {
  const near = (p: Vec2) =>
    a.some((q, i) => {
      const r = a[(i + 1) % a.length]!;
      const dx = r.x - q.x;
      const dy = r.y - q.y;
      const l = dx * dx + dy * dy;
      const t = l ? Math.min(1, Math.max(0, ((p.x - q.x) * dx + (p.y - q.y) * dy) / l)) : 0;
      return Math.hypot(p.x - q.x - t * dx, p.y - q.y - t * dy) <= tol;
    });
  return b.every(near);
}

/** How close an end must come to the mirror line to join its reflection there, mm. */
export const MIRROR_SNAP = 3;
/** A reflection this close to the stroke itself (drawn along the line) isn't added again, mm. */
const SAME_TOLERANCE = 0.5;

/**
 * A freehand stroke and its reflection, as the strokes to add: the two joined into one where
 * an end touches the line (`snap` mm or closer), or both apart; just the stroke when its
 * reflection is the stroke itself.
 */
export function mirrorStroke(points: Vec2[], m: MirrorLine, snap = MIRROR_SNAP): Vec2[][] {
  if (points.length < 2) return [points];
  const mirrored = points.map((p) => reflect(p, m));
  if (sameLine(points, mirrored, SAME_TOLERANCE)) return [points];
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const startOn = distanceToLine(first, m) <= snap;
  const endOn = distanceToLine(last, m) <= snap;
  const a = onLine(first, m);
  const b = onLine(last, m);
  const inner = points.slice(1, -1);
  const innerBack = inner.map((p) => reflect(p, m)).reverse();
  // Both ends on the line, apart: a closed outline, back to where it started.
  if (startOn && endOn && Math.hypot(a.x - b.x, a.y - b.y) > snap)
    return [[a, ...inner, b, ...innerBack, a]];
  // One end on it: one line through the mirror.
  if (startOn) return [[...mirrored.slice(1).reverse(), a, ...points.slice(1)]];
  if (endOn) return [[...points.slice(0, -1), b, ...mirrored.slice(0, -1).reverse()]];
  return [points, mirrored];
}

/** A placed shape's reflection, or null if it's the shape itself (it sits across the line). */
export function mirrorShape(points: Vec2[], m: MirrorLine): Vec2[] | null {
  const mirrored = points.map((p) => reflect(p, m)).reverse();
  return sameLine(points, mirrored, SAME_TOLERANCE) ? null : mirrored;
}
