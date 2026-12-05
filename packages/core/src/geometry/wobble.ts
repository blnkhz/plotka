import { perlin } from '../fills/wavy';
import type { Vec2 } from './vec2';

/**
 * Moves lines about by smooth noise: every point by the same field, so lines that meet still
 * meet. `amount` mm at most (about), features about `scale` mm across. Lines are resampled
 * `step` mm apart first so straight lines bend too.
 */
export function wobble(lines: Vec2[][], amount: number, scale: number, step: number): Vec2[][] {
  const n = perlin(7);
  const move = (p: Vec2): Vec2 => ({
    x: p.x + amount * n(p.x / scale, p.y / scale),
    y: p.y + amount * n(p.x / scale + 31.7, p.y / scale + 17.3),
  });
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
