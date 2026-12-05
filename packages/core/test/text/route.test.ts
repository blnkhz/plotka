import { describe, expect, it } from 'vitest';
import { openLoops, routeStrokes, strokeOutline, type Vec2 } from '../../src';

const L = (...pts: [number, number][]): Vec2[] => pts.map(([x, y]) => ({ x, y }));
const length = (l: Vec2[]) =>
  l.reduce((s, p, i) => (i ? s + Math.hypot(p.x - l[i - 1]!.x, p.y - l[i - 1]!.y) : s), 0);
/** Is p on one of the strokes' segments? */
const onStrokes = (strokes: Vec2[][], p: Vec2) =>
  strokes.some((l) =>
    l.some((a, i) => {
      const b = l[i + 1];
      if (!b) return false;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.min(Math.max(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0), 1) : 0;
      return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) < 1e-6;
    }),
  );
/** Every input segment is drawn: its ends and middle lie on the strokes. */
const covers = (strokes: Vec2[][], lines: Vec2[][]) =>
  lines.every((l) =>
    l.every((a, i) => {
      const b = l[i + 1] ?? a;
      return [a, b, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }].every((p) => onStrokes(strokes, p));
    }),
  );

describe('routeStrokes', () => {
  const start = { x: 0, y: 0 };
  const end = { x: 4, y: 0 };
  const base = L([0, 0], [4, 0]);

  it('a T on the baseline: one stroke, going back down the stem', () => {
    const lines = [base, L([2, 0], [2, -5])];
    const s = routeStrokes(lines, start, end);
    expect(s).toHaveLength(1);
    expect(s[0]![0]).toEqual(start);
    expect(s[0]![s[0]!.length - 1]).toEqual(end);
    expect(length(s[0]!)).toBeCloseTo(4 + 10);
    expect(covers(s, lines)).toBe(true);
  });

  it('joins lines where they cross, and draws shared stretches once', () => {
    // An X standing on the baseline, its bottom-left leg along part of it.
    const lines = [base, L([0, -4], [4, 0]), L([4, -4], [0, 0]), L([1, 0], [3, 0])];
    const s = routeStrokes(lines, start, end);
    expect(s).toHaveLength(1);
    expect(covers(s, lines)).toBe(true);
    // Baseline 4 and legs 2·√32, plus the cheapest way back: from tip to tip through the
    // crossing (√32) and along the baseline once more (4).
    expect(length(s[0]!)).toBeCloseTo(8 + 3 * Math.sqrt(32), 6);
  });

  it('a circle touching the baseline is joined where it touches', () => {
    const circle: Vec2[] = Array.from({ length: 73 }, (_, i) => ({
      x: 2 + 2 * Math.cos((i * 5 * Math.PI) / 180),
      y: -2 + 2 * Math.sin((i * 5 * Math.PI) / 180),
    }));
    circle[18] = { x: 2, y: 0 }; // exactly on the baseline
    const s = routeStrokes([base, circle], start, end);
    expect(s).toHaveLength(1);
    // Nothing needs drawing twice: the circle is a loop off the baseline.
    expect(length(s[0]!)).toBeCloseTo(4 + length(circle), 6);
  });

  it('parts that float are strokes of their own, from their left end', () => {
    const lines = [base, L([3, -3], [1, -3])];
    const s = routeStrokes(lines, start, end);
    expect(s).toHaveLength(2);
    expect(s[1]).toEqual(L([1, -3], [3, -3]));
  });
});

describe('openLoops and strokeOutline', () => {
  const base = L([0, 0], [10, 0]);
  it('cuts a loop standing on the baseline once, leaving a clear gap', () => {
    // A box standing on the baseline: stems at 2 and 8, a bar across at −4.
    const lines = [L([2, 0], [2, -4], [8, -4], [8, 0])];
    const opened = openLoops(lines, [base], 0.5);
    const ring = strokeOutline(opened, 0.5);
    expect(ring).toHaveLength(1); // one outline, no hole
    expect(strokeOutline([base, ...lines], 0.5)).toHaveLength(2); // closed: outside and hole
    // The baseline is all there.
    expect(covers(opened, [base])).toBe(true);
  });
  it('a band along a line: its length times its width, with round ends', () => {
    const [ring] = strokeOutline([L([0, 0], [10, 0])], 2);
    const a =
      Math.abs(
        ring!.reduce((s, p, i) => {
          const q = ring![(i + 1) % ring!.length]!;
          return s + p.x * q.y - q.x * p.y;
        }, 0),
      ) / 2;
    expect(a).toBeCloseTo(20 + Math.PI, 1);
  });
});
