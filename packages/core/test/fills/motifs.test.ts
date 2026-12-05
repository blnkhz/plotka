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
  if (l.closed) {
    // A ring: the mean distance from its middle (its bounds miss the samples' gaps).
    const c = l.points.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
    c.x /= l.points.length;
    c.y /= l.points.length;
    return l.points.reduce((s, p) => s + Math.hypot(p.x - c.x, p.y - c.y), 0) / l.points.length;
  }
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

  describe('shapes', () => {
    const one = (o: Partial<MotifOptions>) => fill({ step: 200, ...o })[0]!;
    const dist = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y);

    it('an S-curve: two half circles through the middle, bulging opposite ways', () => {
      const s = one({ motif: 'sCurve' });
      const b = bounds(s);
      expect(s.closed).toBe(false);
      // Upright: as tall as the motif, half as wide, from top to bottom.
      expect(b.maxY - b.minY).toBeCloseTo(10, 3);
      expect(b.maxX - b.minX).toBeCloseTo(5, 1);
      const top = s.points[0]!;
      const end = s.points.at(-1)!;
      expect(top.y).toBeCloseTo(b.minY, 6);
      expect(end.y).toBeCloseTo(b.maxY, 6);
      // Ends in line, through the middle; the top half bulges left, the bottom one right.
      expect(top.x).toBeCloseTo(end.x, 6);
      const c = { x: top.x, y: (top.y + end.y) / 2 };
      expect(s.points.some((p) => dist(p, c) < 1e-9)).toBe(true);
      const upper = s.points.filter((p) => p.y < c.y - 0.1);
      const lower = s.points.filter((p) => p.y > c.y + 0.1);
      expect(upper.every((p) => p.x <= c.x + 1e-9)).toBe(true);
      expect(lower.every((p) => p.x >= c.x - 1e-9)).toBe(true);
      // Lying: as wide as the motif.
      const lying = bounds(one({ motif: 'sCurve', facing: 'up' }));
      expect(lying.maxX - lying.minX).toBeCloseTo(10, 3);
      expect(lying.maxY - lying.minY).toBeCloseTo(5, 1);
    });

    it("a chevron: the arc's tips and middle joined straight, its opening from the sweep", () => {
      const v = one({ motif: 'chevron' });
      expect(v.points).toHaveLength(3);
      const [a, apex, b] = v.points as [Vec2, Vec2, Vec2];
      // Opens right: the apex 5 mm left of the tips, which are 10 mm apart.
      expect(a.y).toBeLessThan(b.y);
      expect(b.y - a.y).toBeCloseTo(10, 6);
      expect(a.x - apex.x).toBeCloseTo(5, 6);
      // A wider sweep: the tips curl back past the apex's line.
      const wide = one({ motif: 'chevron', sweep: 270 });
      const w = wide.points as [Vec2, Vec2, Vec2];
      expect(w[0].x).toBeGreaterThan(w[1].x);
      expect(dist(w[0], w[2])).toBeCloseTo(10 * Math.SQRT1_2, 3);
    });

    it("a circle motif: closed rings the motif's size", () => {
      const rings = fill({ motif: 'circle' });
      expect(rings.every((r) => r.closed)).toBe(true);
      expect(radius(rings[0]!)).toBeCloseTo(5, 2);
    });

    it('whole chevrons stay inside a concave shape, between their points too', () => {
      // An L: chevrons near the inner corner must not cut across it.
      const L: FillRegion = {
        outer: [
          [
            { x: 0, y: 0 },
            { x: 20, y: 0 },
            { x: 20, y: 20 },
            { x: 60, y: 20 },
            { x: 60, y: 40 },
            { x: 0, y: 40 },
          ],
        ],
        fillRule: 'nonzero',
      };
      const vs = fill({ motif: 'chevron', step: 20, rowShift: 100, seed: 5 }, L);
      expect(vs.length).toBeGreaterThan(5);
      for (const v of vs)
        for (let i = 1; i < v.points.length; i++)
          for (let t = 0; t <= 1; t += 0.05) {
            const p = v.points[i - 1]!;
            const q = v.points[i]!;
            const m = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
            expect(shapeContains(L.outer, m) || m.x <= 20 + 1e-3 || m.y >= 20 - 1e-3).toBe(true);
          }
    });
  });

  describe('accent kinds', () => {
    const big = rect(0, 0, 300, 300);
    const all = (accentKind: MotifOptions['accentKind'], o: Partial<MotifOptions> = {}) =>
      fill({ accents: 100, accentKind, ...o }, big);

    it('dots: circles 40% of the motif size', () => {
      const dots = all('dot', { sizeLevels: 1 });
      expect(dots.every((d) => d.closed)).toBe(true);
      for (const d of dots.slice(0, 20)) expect(radius(d)).toBeCloseTo(2, 2);
    });

    it('big: the motif at twice the size', () => {
      const arcs = all('big', { sizeLevels: 1 });
      expect(arcs.length).toBeGreaterThan(0);
      for (const a of arcs) {
        expect(a.closed).toBe(false);
        expect(radius(a)).toBeCloseTo(10, 2);
      }
    });

    it('gaps: left out', () => {
      expect(all('gap')).toEqual([]);
      const some = fill({ accents: 30, accentKind: 'gap' }, big).length;
      expect(some).toBeLessThan(fill({ accents: 0 }, big).length);
      expect(some).toBeGreaterThan(0);
    });

    it('a mix uses every kind', () => {
      const mixed = all('mix', { sizeLevels: 1 });
      const radii = new Set(
        mixed.map((m) =>
          m.closed ? `circle ${radius(m).toFixed(2)}` : `arc ${radius(m).toFixed(2)}`,
        ),
      );
      expect(radii).toEqual(new Set(['circle 5.00', 'circle 2.00', 'arc 10.00']));
      // Gaps too: fewer motifs than without accents.
      expect(mixed.length).toBeLessThan(fill({ accents: 0, sizeLevels: 1 }, big).length);
    });

    it('full circles stay the default, with the same rows as before for a seed', () => {
      expect(fill({ accents: 20, seed: 9 })).toEqual(
        fill({ accents: 20, seed: 9, accentKind: 'circle' }),
      );
    });
  });

  describe('ragged ends', () => {
    const key = (l: Polyline) =>
      l.points.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`).join(' ');
    /** Each row's leftmost and rightmost motif's left edge, by row top. */
    const rowEnds = (ls: Polyline[]) => {
      const rows = new Map<number, [number, number]>();
      for (const l of ls) {
        const b = bounds(l);
        const y = Math.round(b.minY);
        const e = rows.get(y);
        rows.set(y, e ? [Math.min(e[0], b.minX), Math.max(e[1], b.minX)] : [b.minX, b.minX]);
      }
      return rows;
    };
    const tall = rect(0, 0, 200, 300);

    it('off by default: 0 gives the same rows as no setting', () => {
      expect(fill({ raggedEdges: 0, accents: 10, seed: 3 })).toEqual(
        fill({ accents: 10, seed: 3 }),
      );
    });

    it('pulls row ends in by varying amounts, keeping the rest of each row', () => {
      const full = fill({ seed: 2 }, tall);
      const ragged = fill({ seed: 2, raggedEdges: 100 }, tall);
      expect(ragged.length).toBeLessThan(full.length);
      // Only motifs from the full rows, the same way round.
      const keys = new Set(full.map(key));
      for (const l of ragged) expect(keys.has(key(l))).toBe(true);
      // Every row keeps some motifs; its ends vary from row to row.
      const fullEnds = rowEnds(full);
      const ends = rowEnds(ragged);
      expect(ends.size).toBe(fullEnds.size);
      const lefts = new Set([...ends.values()].map(([l]) => l.toFixed(3)));
      const rights = new Set([...ends.values()].map(([, r]) => r.toFixed(3)));
      expect(lefts.size).toBeGreaterThan(5);
      expect(rights.size).toBeGreaterThan(5);
      // Each end moves in by at most 45% of the row's width, plus up to one step (4 mm) to the
      // next motif.
      for (const [y, [l, r]] of ends) {
        const [fl, fr] = fullEnds.get(y)!;
        expect(l - fl).toBeLessThanOrEqual(0.45 * (fr - fl) + 4 + 1e-6);
        expect(fr - r).toBeLessThanOrEqual(0.45 * (fr - fl) + 4 + 1e-6);
      }
    });

    it('more ragged pulls in further', () => {
      const some = fill({ seed: 2, raggedEdges: 30 }, tall).length;
      const lots = fill({ seed: 2, raggedEdges: 90 }, tall).length;
      expect(lots).toBeLessThan(some);
    });

    it('same seed, same edge; another seed, another', () => {
      const a = fill({ seed: 4, raggedEdges: 70 }, tall);
      expect(fill({ seed: 4, raggedEdges: 70 }, tall)).toEqual(a);
      expect(fill({ seed: 5, raggedEdges: 70 }, tall)).not.toEqual(a);
    });

    it('cut motifs: some rows still reach the outline, all inside it', () => {
      const cut = fill({ seed: 2, raggedEdges: 60, cutMotifs: true }, tall);
      const pts = cut.flatMap((l) => l.points);
      expect(pts.every((p) => p.x >= -1e-6 && p.x <= 200 + 1e-6)).toBe(true);
      expect(pts.some((p) => p.x < 1e-3)).toBe(true);
      expect(cut.length).toBeLessThan(fill({ seed: 2, cutMotifs: true }, tall).length);
    });

    it('a gap at the end of a row does not move the edge', () => {
      // Rows don't shift (rowShift 0), so gaps only leave motifs out of the same ragged rows.
      const plain = fill({ seed: 6, raggedEdges: 60 }, tall);
      const gaps = fill({ seed: 6, raggedEdges: 60, accents: 30, accentKind: 'gap' }, tall);
      const keys = new Set(plain.map(key));
      for (const l of gaps) expect(keys.has(key(l))).toBe(true);
      expect(gaps.length).toBeLessThan(plain.length);
      expect(gaps.length).toBeGreaterThan(plain.length * 0.5);
    });
  });
});
