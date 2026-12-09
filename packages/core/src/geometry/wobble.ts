import { perlin } from '../fills/wavy';
import type { Vec2 } from './vec2';

const HALF_SQRT2 = Math.SQRT2 / 2;

/**
 * Moves lines about by smooth noise: every point by the same field, so lines that meet still
 * meet. `amount` mm at most (about), features about `scale` mm across. Lines are resampled
 * `step` mm apart first so straight lines bend too.
 *
 * With a `mirror` line (through `center`, at `angle` degrees) the field is symmetric about it:
 * a point and its reflection move as each other's reflections, and points on the line stay on
 * it. Each move is the average of the field there and the reflected field at the reflection
 * (times √2, to keep it as rough).
 */
export function wobble(
  lines: Vec2[][],
  amount: number,
  scale: number,
  step: number,
  mirror?: { center: Vec2; angle: number },
): Vec2[][] {
  const n = perlin(7);
  const field = (p: Vec2): Vec2 => ({
    x: amount * n(p.x / scale, p.y / scale),
    y: amount * n(p.x / scale + 31.7, p.y / scale + 17.3),
  });
  const ux = mirror ? Math.cos((mirror.angle * Math.PI) / 180) : 0;
  const uy = mirror ? Math.sin((mirror.angle * Math.PI) / 180) : 0;
  /** A vector reflected in the line's direction. */
  const flip = (v: Vec2): Vec2 => {
    const t = 2 * (v.x * ux + v.y * uy);
    return { x: t * ux - v.x, y: t * uy - v.y };
  };
  const move = (p: Vec2): Vec2 => {
    if (!mirror) {
      const d = field(p);
      return { x: p.x + d.x, y: p.y + d.y };
    }
    const c = mirror.center;
    const r = flip({ x: p.x - c.x, y: p.y - c.y });
    const a = field(p);
    const b = flip(field({ x: c.x + r.x, y: c.y + r.y }));
    // Averaging two unrelated values makes them about √2 smaller: scaled back up, so the same
    // amount looks as rough mirrored or not.
    return { x: p.x + (a.x + b.x) * HALF_SQRT2, y: p.y + (a.y + b.y) * HALF_SQRT2 };
  };
  return lines.map((l) => {
    const out: Vec2[] = [move(l[0]!)];
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1]!;
      const b = l[i]!;
      const k = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
      for (let j = 1; j <= k; j++)
        out.push(move({ x: a.x + ((b.x - a.x) * j) / k, y: a.y + ((b.y - a.y) * j) / k }));
    }
    return out;
  });
}
