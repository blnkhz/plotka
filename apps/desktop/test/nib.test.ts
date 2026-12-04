import { describe, expect, it } from 'vitest';
import { nibHalf, nibPolygons, nibQuads, PARALLEL_SIZES } from '../src/renderer/src/lib/nib';
import type { Vec2 } from '@plotka/core';

const signedArea = (q: Vec2[]) =>
  q.reduce((a, p, i) => {
    const n = q[(i + 1) % q.length]!;
    return a + (p.x * n.y - n.x * p.y);
  }, 0) / 2;

/** How wide the swept band is across a straight stroke (area / length). */
const bandWidth = (pts: Vec2[], angle: number, width = 4) => {
  const quads = nibQuads(pts, false, { width, angle }, 0);
  const len = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
  return quads.reduce((a, q) => a + Math.abs(signedArea(q)), 0) / len;
};

describe('parallel pen preview (flat nib)', () => {
  it('has the Pilot Parallel sizes', () => {
    expect(PARALLEL_SIZES).toEqual([1.5, 2.4, 3.0, 3.8, 4.5, 6.0]);
  });

  it('angle is counterclockwise from horizontal as seen (y down)', () => {
    const h = nibHalf({ width: 2, angle: 90 });
    expect(h.x).toBeCloseTo(0);
    expect(h.y).toBeCloseTo(-1); // up on the paper
  });

  it('is widest across the nib and only a hairline along its edge', () => {
    const horizontal = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];
    expect(bandWidth(horizontal, 90)).toBeCloseTo(4); // nib upright: full width
    expect(bandWidth(horizontal, 30)).toBeCloseTo(4 * Math.sin(Math.PI / 6)); // 2 mm
    expect(nibQuads(horizontal, false, { width: 4, angle: 0 }, 0)).toHaveLength(0);
    // With the hairline: a fine line remains along the edge.
    const hair = nibQuads(horizontal, false, { width: 4, angle: 0 }, 0.15);
    expect(hair).toHaveLength(1);
    expect(Math.abs(signedArea(hair[0]!)) / 10).toBeCloseTo(0.15);
  });

  it('winds every quad the same way, whichever way the line goes', () => {
    const zigzag = [
      { x: 0, y: 0 },
      { x: 10, y: 5 },
      { x: 0, y: 10 },
      { x: 10, y: 15 },
      { x: 3, y: 1 },
    ];
    const quads = nibQuads(zigzag, true, { width: 3, angle: 45 });
    expect(quads).toHaveLength(10); // closed: back to the start too; nib band + hairline each
    const signs = quads.map((q) => Math.sign(signedArea(q)));
    expect(new Set(signs).size).toBe(1);
  });
});

/** Winding number of p around a set of polygons: inside when nonzero. */
const winding = (polys: Vec2[][], p: Vec2) => {
  let w = 0;
  for (const poly of polys)
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const side = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
      if (a.y <= p.y && b.y > p.y && side > 0) w++;
      else if (a.y > p.y && b.y <= p.y && side < 0) w--;
    }
  return w;
};

describe('nibPolygons: the same ink as nibQuads, in fewer shapes', () => {
  const arc = (r: number, from: number, to: number, n = 40): Vec2[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return { x: 10 + r * Math.cos(a), y: 10 + r * Math.sin(a) };
    });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const walk: Vec2[] = [{ x: 10, y: 10 }];
  for (let i = 0; i < 60; i++) {
    const p = walk.at(-1)!;
    walk.push({ x: p.x + (rnd() - 0.5) * 3, y: p.y + (rnd() - 0.5) * 3 });
  }
  const lines: [string, Vec2[], boolean][] = [
    ['half circle', arc(6, Math.PI / 2, (3 * Math.PI) / 2), false],
    ['circle', arc(5, 0, 2 * Math.PI, 48).slice(0, -1), true],
    [
      'S-curve',
      [
        ...arc(3, -Math.PI / 2, Math.PI / 2).reverse(),
        ...arc(3, -Math.PI / 2, -1.5 * Math.PI).map((p) => ({ x: p.x, y: p.y + 6 })),
      ],
      false,
    ],
    [
      'zigzag',
      [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
        { x: 0, y: 10 },
        { x: 10, y: 15 },
        { x: 3, y: 1 },
      ],
      true,
    ],
    ['random walk', walk, false],
  ];

  for (const [name, pts, closed] of lines)
    for (const angle of [0, 30, 45, 90, 135])
      it(`${name}, nib at ${angle}°`, () => {
        const nib = { width: 3.8, angle };
        const quads = nibQuads(pts, closed, nib);
        const polys = nibPolygons(pts, closed, nib);
        expect(polys.length).toBeLessThanOrEqual(quads.length);
        // Every quad is wound the same way, so the reference is "inside some quad".
        let checked = 0;
        for (let y = -2; y <= 24; y += 0.37)
          for (let x = -4; x <= 24; x += 0.41) {
            const p = { x, y };
            const ref = quads.some((q) => winding([q], p) !== 0);
            const got = winding(polys, p) !== 0;
            // Points within a hair of an edge can fall either way.
            if (ref !== got) {
              const near = quads.some((q) =>
                q.some((a, i) => {
                  const b = q[(i + 1) % q.length]!;
                  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
                  const t = Math.max(
                    0,
                    Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len ** 2),
                  );
                  return Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y) < 0.1;
                }),
              );
              expect(near, `(${x.toFixed(2)}, ${y.toFixed(2)})`).toBe(true);
            }
            checked++;
          }
        expect(checked).toBeGreaterThan(1000);
      });

  it('a half circle is one polygon, plus hairlines only near its tips', () => {
    const polys = nibPolygons(arc(6, Math.PI / 2, (3 * Math.PI) / 2), false, {
      width: 3.8,
      angle: 0,
    });
    expect(polys.length).toBeLessThan(6);
    expect(
      nibQuads(arc(6, Math.PI / 2, (3 * Math.PI) / 2), false, { width: 3.8, angle: 0 }).length,
    ).toBe(80);
  });
});

describe('blackletter sized from the nib', () => {
  it('follows the nib width, and leaves text with its own size alone', async () => {
    const { useStore } = await import('../src/renderer/src/store');
    const s = useStore.getState();
    const a = s.addText();
    const b = s.addText();
    s.updateText(a, { font: 'blackletter', matchNib: true, size: 7 * s.view.nib.width });
    s.updateText(b, { font: 'blackletterOrnate', size: 12 });
    const c = s.addText();
    s.updateText(c, { font: 'blackletterOrnate', matchNib: true, size: 1 });
    s.setView({ nib: { ...useStore.getState().view.nib, width: 2.4 } });
    const texts = useStore.getState().texts;
    expect(texts.find((t) => t.id === a)!.size).toBeCloseTo(16.8);
    expect(texts.find((t) => t.id === b)!.size).toBe(12);
    expect(texts.find((t) => t.id === c)!.size).toBeCloseTo(16.8);
    // Each font by its own proportion: the Gothic's capitals are 6 nib widths.
    const g = s.addText();
    s.updateText(g, { font: 'penGothic', matchNib: true, size: 1 });
    s.setView({ nib: { ...useStore.getState().view.nib, width: 3 } });
    expect(useStore.getState().texts.find((t) => t.id === g)!.size).toBeCloseTo(18);
    expect(useStore.getState().texts.find((t) => t.id === a)!.size).toBeCloseTo(21);
    // The document's text layer was redrawn at the new size.
    const layer = useStore.getState().doc!.layers.find((l) => l.id === `text-${a}`)!;
    const ys = layer.strokes.flatMap((l) => l.points.map((p) => p.y));
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(16);
  });
});
