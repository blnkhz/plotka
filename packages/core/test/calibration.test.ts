import { describe, expect, it } from 'vitest';
import { calibrationSheet, documentBounds, importSvg } from '../src';

describe('calibration sheet', () => {
  for (const [paper, w, h] of [
    ['a4', 210, 297],
    ['letter', 215.9, 279.4],
  ] as const)
    it(`${paper}: the page's size, everything inside 15 mm margins`, () => {
      const doc = importSvg(calibrationSheet(paper));
      expect(doc.width).toBeCloseTo(w, 1);
      expect(doc.height).toBeCloseTo(h, 1);
      // Lines only: nothing for the app to fill.
      expect(doc.layers.every((l) => l.fills.length === 0)).toBe(true);
      const b = documentBounds(doc);
      expect(b.minX).toBeGreaterThanOrEqual(15 - 0.6);
      expect(b.minY).toBeGreaterThanOrEqual(15 - 0.6);
      expect(b.maxX).toBeLessThanOrEqual(w - 15 + 0.6);
      expect(b.maxY).toBeLessThanOrEqual(h - 15 + 0.6);
    });

  it('has the 100 mm square at true size', () => {
    const doc = importSvg(calibrationSheet('a4'));
    const square = doc.layers
      .flatMap((l) => l.strokes)
      .find((s) => {
        const xs = s.points.map((p) => p.x);
        const ys = s.points.map((p) => p.y);
        return (
          s.points.length === 5 &&
          Math.abs(Math.max(...xs) - Math.min(...xs) - 100) < 1e-6 &&
          Math.abs(Math.max(...ys) - Math.min(...ys) - 100) < 1e-6
        );
      });
    expect(square).toBeDefined();
  });

  it('comes in sections, as layers plotted top to bottom, every word a layer of its own', () => {
    const doc = importSvg(calibrationSheet('a4'));
    const names = doc.layers.map((l) => l.name);
    expect(names.slice(0, 4)).toEqual(['Logo', 'Title', 'Header', 'Square and circle']);
    expect(names).toContain('Plotka in Script');
    expect(names[names.length - 1]).toBe('Footer');
    expect(doc.source?.hasLayers).toBe(true);
  });

  it('is the same every time', () => {
    expect(calibrationSheet('letter')).toBe(calibrationSheet('letter'));
  });
});
