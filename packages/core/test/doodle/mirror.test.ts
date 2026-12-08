import { describe, expect, it } from 'vitest';
import {
  itemMirror,
  moveItem,
  processItem,
  type DoodleStroke,
  defaultDoodleSettings,
  itemShape,
  mirrorShape,
  mirrorStroke,
  primitiveStroke,
  reflect,
  shapeArea,
  type MirrorLine,
  type Vec2,
} from '../../src';
import { wobble } from '../../src/geometry/wobble';

const upright: MirrorLine = { center: { x: 50, y: 50 }, angle: 90 };
const close = (a: Vec2, b: Vec2) => {
  expect(a.x).toBeCloseTo(b.x, 9);
  expect(a.y).toBeCloseTo(b.y, 9);
};

describe('mirror', () => {
  it('reflects in an upright, a level and a slanted line', () => {
    close(reflect({ x: 40, y: 10 }, upright), { x: 60, y: 10 });
    close(reflect({ x: 40, y: 10 }, { center: { x: 50, y: 50 }, angle: 0 }), { x: 40, y: 90 });
    close(reflect({ x: 60, y: 50 }, { center: { x: 50, y: 50 }, angle: 45 }), { x: 50, y: 60 });
    // Reflecting twice gives the point back.
    const m = { center: { x: 13, y: 7 }, angle: 33 };
    close(reflect(reflect({ x: 3, y: 91 }, m), m), { x: 3, y: 91 });
  });

  it('adds the reflection of a stroke away from the line', () => {
    const pts = [
      { x: 10, y: 10 },
      { x: 20, y: 30 },
    ];
    const out = mirrorStroke(pts, upright);
    expect(out).toHaveLength(2);
    expect(out[0]).toBe(pts);
    close(out[1]![1]!, { x: 80, y: 30 });
  });

  it('joins half a shape drawn against the line into a closed outline', () => {
    // Half a diamond, from the top of the line round to its bottom.
    const half = [
      { x: 49, y: 20 },
      { x: 30, y: 50 },
      { x: 51, y: 80 },
    ];
    const [loop, ...rest] = mirrorStroke(half, upright);
    expect(rest).toEqual([]);
    expect(loop![0]).toEqual({ x: 50, y: 20 });
    expect(loop!.at(-1)).toEqual({ x: 50, y: 20 });
    // It's a closed shape now: the whole diamond, 40 wide and 60 tall.
    const shape = itemShape(
      { points: loop!, exact: true },
      { ...defaultDoodleSettings(), smoothing: 0 },
    );
    expect(Math.abs(shapeArea(shape!))).toBeCloseTo(1200, 0);
  });

  it('joins a stroke with one end on the line into one line through it', () => {
    const pts = [
      { x: 50.5, y: 10 },
      { x: 30, y: 30 },
    ];
    const [line, ...rest] = mirrorStroke(pts, upright);
    expect(rest).toEqual([]);
    expect(line).toHaveLength(3);
    close(line![0]!, { x: 70, y: 30 });
    close(line![1]!, { x: 50, y: 10 });
    close(line![2]!, { x: 30, y: 30 });
  });

  it("doesn't add a stroke drawn along the line again", () => {
    const along = [
      { x: 50, y: 10 },
      { x: 50, y: 90 },
    ];
    expect(mirrorStroke(along, upright)).toEqual([along]);
  });

  it('reflects placed shapes, unless they sit across the line evenly', () => {
    const off = primitiveStroke('triangle', { x: 10, y: 10 }, { x: 30, y: 30 }).points;
    expect(mirrorShape(off, upright)![0]!.x).toBeGreaterThan(70);
    const across = primitiveStroke('rectangle', { x: 40, y: 10 }, { x: 60, y: 30 }).points;
    expect(mirrorShape(across, upright)).toBeNull();
  });
});

describe('mirrored noise', () => {
  const m: MirrorLine = { center: { x: 50, y: 50 }, angle: 70 };
  const s = { ...defaultDoodleSettings(), noise: 4, smoothing: 0, style: 'lines' as const };
  const left = [
    { x: 20, y: 20 },
    { x: 35, y: 60 },
    { x: 25, y: 90 },
  ];
  const right = left.map((p) => reflect(p, m));
  const path = (points: Vec2[], settings = s) => {
    const p = processItem({ points, mirror: m }, settings)!;
    return p.kind === 'lines' ? p.points : [];
  };

  it('moves a stroke and its reflection as reflections of each other', () => {
    const a = path(left);
    const b = path(right);
    expect(a.length).toBeGreaterThan(10);
    // Same noise, mirrored: every point of one is the reflection of a point of the other.
    for (const p of b) {
      const q = reflect(p, m);
      expect(Math.min(...a.map((r) => Math.hypot(r.x - q.x, r.y - q.y)))).toBeLessThan(0.05);
    }
  });

  it('keeps points on the line on it, so joined halves stay joined', () => {
    const moved = wobble([[m.center]], 4, 16, 0.5, m)[0]![0]!;
    const back = reflect(moved, m);
    expect(Math.hypot(back.x - moved.x, back.y - moved.y)).toBeLessThan(1e-9);
    expect(Math.hypot(moved.x - m.center.x, moved.y - m.center.y)).toBeGreaterThan(0);
  });

  it('lets each side wobble its own way with Mirror the noise off', () => {
    const off = { ...s, mirrorNoise: false };
    const a = path(left, off);
    const b = path(right, off);
    const worst = Math.max(
      ...b.map((p) => {
        const q = reflect(p, m);
        return Math.min(...a.map((r) => Math.hypot(r.x - q.x, r.y - q.y)));
      }),
    );
    expect(worst).toBeGreaterThan(0.5);
  });

  it('moves the mirror line with a stroke, and finds the line a combined shape shares', () => {
    const moved = moveItem({ points: left, mirror: m }, 5, -2) as DoodleStroke;
    expect(moved.mirror).toEqual({ ...m, center: { x: 55, y: 48 } });
    const both = {
      op: 'union' as const,
      items: [
        { points: left, mirror: m },
        { points: right, mirror: m },
      ],
    };
    expect(itemMirror(both)).toEqual(m);
    expect(
      itemMirror({ op: 'union', items: [{ points: left, mirror: m }, { points: right }] }),
    ).toBeUndefined();
  });
});
