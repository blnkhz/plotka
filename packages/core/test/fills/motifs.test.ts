import { describe, expect, it } from 'vitest';
import {
  fillRegion,
  MOTIF_DEFAULTS,
  motifFill,
  shapeContains,
  type FillRegion,
  type MotifOptions,
  type Polyline,
  type Vec2,
} from '../../src';

const rect = (x: number, y: number, w: number, h: number): FillRegion => ({
  outer: [
    [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ],
  ],
  fillRule: 'nonzero',
});
const base: MotifOptions = {
  spacing: 10,
  inset: 0,
  facing: 'right',
  sweep: 180,
  step: 40,
  sizeLevels: 1,
  sizeMin: 50,
  rowShift: 0,
  accents: 0,
  seed: 1,
  cutMotifs: false,
};
const fill = (o: Partial<MotifOptions> = {}, region = rect(0, 0, 100, 60)) =>
  motifFill(region, { ...base, ...o });
const bounds = (l: Polyline) => {
  const xs = l.points.map((p) => p.x);
  const ys = l.points.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
};
/** The center of an arc's circle: its tips are a diameter apart for a 180° arc. */
const radius = (l: Polyline) => {
  const b = bounds(l);
  return (b.maxY - b.minY) / 2;
};

describe('motif rows', () => {
  it('stacks rows of half circles, a spacing tall, each opening to the right', () => {
    const arcs = fill();
    // 60 mm tall, 10 mm rows: 6 rows.
    const rows = new Set(arcs.map((a) => Math.round(bounds(a).minY)));
    expect([...rows].sort((a, b) => a - b)).toEqual([0, 10, 20, 30, 40, 50]);
    for (const a of arcs) {
      expect(a.closed).toBe(false);
      expect(radius(a)).toBeCloseTo(5, 3);
      // Opens right: both tips on the right, the bulge 5 mm to their left.
      const first = a.points[0]!;
      const last = a.points.at(-1)!;
      expect(first.x).toBeCloseTo(last.x, 6);
      expect(bounds(a).minX).toBeCloseTo(first.x - 5, 3);
      // Drawn the same way round: top tip first.
      expect(first.y).toBeLessThan(last.y);
    }
  });

  it('steps motifs by the step share of their size, and draws only whole ones', () => {
    const arcs = fill({ step: 40 });
    const row = arcs
      .filter((a) => bounds(a).minY < 1)
      .map((a) => a.points[0]!.x)
      .sort((a, b) => a - b);
    for (let i = 1; i < row.length; i++) expect(row[i]! - row[i - 1]!).toBeCloseTo(4, 6);
    for (const a of arcs)
      for (const p of a.points) {
        expect(p.x).toBeGreaterThanOrEqual(-1e-6);
        expect(p.x).toBeLessThanOrEqual(100 + 1e-6);
      }
  });

  it('cuts motifs at the outline when asked, so more of the edge is covered', () => {
    const whole = fill();
    const cut = fill({ cutMotifs: true });
    expect(cut.length).toBeGreaterThan(whole.length);
    for (const a of cut) for (const p of a.points) expect(p.x).toBeGreaterThanOrEqual(-1e-3);
  });

  it('keeps whole motifs inside a round shape', () => {
    const n = 64;
    const circle: Vec2[] = Array.from({ length: n }, (_, i) => ({
      x: 50 + 40 * Math.cos((2 * Math.PI * i) / n),
      y: 50 + 40 * Math.sin((2 * Math.PI * i) / n),
    }));
    const region: FillRegion = { outer: [circle], fillRule: 'nonzero' };
    const arcs = fill({}, region);
    expect(arcs.length).toBeGreaterThan(20);
    for (const a of arcs) for (const p of a.points) expect(shapeContains([circle], p)).toBe(true);
  });

  it('turns each facing the right way', () => {
    const tips = (facing: MotifOptions['facing']) => {
      const a = fill({ facing })[0]!;
      const b = bounds(a);
      return { a, b, mid: a.points[Math.floor(a.points.length / 2)]! };
    };
    const left = tips('left');
    expect(left.mid.x).toBeCloseTo(left.b.maxX, 3);
    const up = tips('up');
    expect(up.mid.y).toBeCloseTo(up.b.maxY, 3);
    const down = tips('down');
    expect(down.mid.y).toBeCloseTo(down.b.minY, 3);
  });

  it('row sizes come from a few levels, between the smallest size and the spacing', () => {
    const arcs = fill({ sizeLevels: 3, sizeMin: 50 }, rect(0, 0, 100, 400));
    const sizes = new Set(arcs.map((a) => Number((radius(a) * 2).toFixed(3))));
    for (const s of sizes) expect([5, 7.5, 10]).toContain(s);
    expect(sizes.size).toBeGreaterThan(1);
    // Every motif in a row has the same size.
    const byRow = new Map<number, Set<number>>();
    for (const a of arcs) {
      const k = Number(bounds(a).minY.toFixed(3));
      byRow.set(k, (byRow.get(k) ?? new Set()).add(Number(radius(a).toFixed(3))));
    }
    for (const s of byRow.values()) expect(s.size).toBe(1);
  });

  it('shifts rows sideways, and the same seed gives the same rows', () => {
    const starts = (seed: number) =>
      fill({ rowShift: 100, seed })
        .filter((a) => bounds(a).minY < 1 || Math.abs(bounds(a).minY - 10) < 1)
        .map((a) => Number((a.points[0]!.x % 4).toFixed(3)));
    const s = starts(3);
    expect(new Set(s).size).toBeGreaterThan(1);
    expect(fill({ seed: 3, sizeLevels: 3, rowShift: 50, accents: 10 })).toEqual(
      fill({ seed: 3, sizeLevels: 3, rowShift: 50, accents: 10 }),
    );
    expect(fill({ seed: 3, rowShift: 50 })).not.toEqual(fill({ seed: 4, rowShift: 50 }));
  });

  it('accents swap some motifs for full circles', () => {
    expect(fill({ accents: 0 }).some((a) => a.closed)).toBe(false);
    const some = fill({ accents: 20 }, rect(0, 0, 200, 200));
    const circles = some.filter((a) => a.closed).length;
    expect(circles).toBeGreaterThan(0);
    expect(circles).toBeLessThan(some.length / 2);
    expect(fill({ accents: 100 }).every((a) => a.closed)).toBe(true);
  });

  it('is a fill type, with defaults for settings the fill does not have yet', () => {
    const lines = fillRegion(rect(0, 0, 60, 40), {
      type: 'motifs',
      spacing: 8,
      angle: 45,
      inset: 0,
      connect: true,
    });
    expect(lines.length).toBeGreaterThan(10);
    expect(MOTIF_DEFAULTS.motifSweep).toBe(180);
  });
});
