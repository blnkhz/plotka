import { describe, expect, it } from 'vitest';
import {
  createLayer,
  defaultFillSettings,
  createStep,
  defaultPageSetup,
  BLACKLETTER_CAP_NIBS,
  HERSHEY_FONTS,
  layoutText,
  nibProportions,
  nibTextSize,
  TEXT_FONTS,
  processDocument,
  threadGlyph,
  threadOutlineGlyph,
  GOTHIC_CHARS,
  textLayer,
  withTexts,
  type PlotDocument,
  type Polyline,
  type TextItem,
} from '../../src';

const bounds = (ls: Polyline[]) => {
  const p = ls.flatMap((l) => l.points);
  return {
    minX: Math.min(...p.map((q) => q.x)),
    maxX: Math.max(...p.map((q) => q.x)),
    minY: Math.min(...p.map((q) => q.y)),
    maxY: Math.max(...p.map((q) => q.y)),
  };
};

describe('single-stroke text (LATER-6)', () => {
  it('offers six Hershey styles', () => {
    expect(HERSHEY_FONTS.map((f) => f.name)).toEqual([
      'Sans',
      'Sans bold',
      'Serif',
      'Serif italic',
      'Script',
      'Gothic',
    ]);
  });

  it('capitals are the given size, from y = 0 down to the baseline', () => {
    const { lines } = layoutText('H', { font: 'sans', size: 10 });
    const b = bounds(lines);
    expect(b.minY).toBeCloseTo(0);
    expect(b.maxY).toBeCloseTo(10);
    expect(lines).toHaveLength(3); // H: two uprights and the bar, one stroke each
  });

  it('lays out lines and letters left to right, and aligns lines', () => {
    const one = layoutText('ABC', { font: 'serif', size: 5 });
    const two = layoutText('ABC\nA', { font: 'serif', size: 5, align: 'right' });
    expect(two.width).toBeCloseTo(one.width);
    expect(two.height).toBeGreaterThan(one.height * 1.5);
    // The lone A of the second line sits at the right edge.
    const second = two.lines.filter((l) => l.points.every((p) => p.y > one.height + 1));
    expect(bounds(second).maxX).toBeGreaterThan(two.width * 0.7);
    const spaced = layoutText('ABC', { font: 'serif', size: 5, letterSpacing: 2 });
    expect(spaced.width).toBeCloseTo(one.width + 4);
  });

  it('accented letters keep their base letter; unknown characters become "?"', () => {
    const plain = layoutText('e', { font: 'sans', size: 5 }).lines;
    expect(layoutText('é', { font: 'sans', size: 5 }).lines).toEqual(plain);
    expect(layoutText('✓', { font: 'sans', size: 5 }).lines).toEqual(
      layoutText('?', { font: 'sans', size: 5 }).lines,
    );
  });

  it('every style has every printable character', () => {
    for (const f of HERSHEY_FONTS) {
      const all = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
      const t = layoutText(all, { font: f.id, size: 5 });
      expect(t.lines.length).toBeGreaterThan(90);
      expect(t.width).toBeGreaterThan(0);
    }
  });

  it("Gothic's c and e end in a wedge at the bottom right, like o", () => {
    const size = 21; // 1 mm per Hershey unit
    for (const ch of ['c', 'e']) {
      const t = layoutText(ch, { font: 'gothic', size });
      const o = layoutText('o', { font: 'gothic', size });
      // Three more strokes than Hershey's own (6), reaching the right of the bowl near the baseline.
      expect(t.lines).toHaveLength(9);
      const foot = t.lines.flatMap((l) => l.points).filter((p) => p.y > 17 && p.y < 21.5);
      expect(Math.max(...foot.map((p) => p.x))).toBeGreaterThan(12);
      // One unit wider than Hershey's 14, and still narrower than o.
      expect(t.width).toBeCloseTo(15, 5);
      expect(t.width).toBeLessThan(o.width);
    }
    // Other styles keep Hershey's c.
    expect(layoutText('c', { font: 'sans', size }).lines).toHaveLength(1);
  });
});

describe('blackletter for a parallel pen', () => {
  it('is offered after the Hershey styles and Thread', () => {
    expect(TEXT_FONTS.map((f) => f.id)).toEqual([
      ...HERSHEY_FONTS.map((f) => f.id),
      'thread',
      'threadOutline',
      'threadGothic',
      'blackletter',
      'blackletterOrnate',
      'penGothic',
      'rotunda',
    ]);
  });

  it('capitals are 7 nib widths tall: the given size, from y = 0 to the baseline', () => {
    expect(BLACKLETTER_CAP_NIBS).toBe(7);
    expect(nibTextSize(3.8)).toBeCloseTo(26.6);
    const b = bounds(layoutText('HNE', { font: 'blackletter', size: 14 }).lines);
    expect(b.minY).toBeCloseTo(0);
    expect(b.maxY).toBeCloseTo(14);
    // x-height: 5 nib widths of the 7.
    const x = bounds(layoutText('nmu', { font: 'blackletter', size: 14 }).lines);
    expect(x.minY).toBeCloseTo(4);
  });

  it('has every letter and figure; anything else is "?"', () => {
    const alnum = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const q = layoutText('?', { font: 'blackletter', size: 7 }).lines;
    for (const ch of alnum) {
      const t = layoutText(ch, { font: 'blackletter', size: 7 });
      expect(t.lines.length, ch).toBeGreaterThan(0);
      expect(t.lines, ch).not.toEqual(q);
    }
    expect(layoutText('§', { font: 'blackletter', size: 7 }).lines).toEqual(q);
  });

  it('the ornate one is the plain one with ornaments added, for the same nib', () => {
    const alnum = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const plain = (t: string) => layoutText(t, { font: 'blackletter', size: 7 });
    const ornate = (t: string) => layoutText(t, { font: 'blackletterOrnate', size: 7 });
    let decorated = 0;
    for (const ch of alnum) {
      const p = plain(ch).lines;
      const o = ornate(ch).lines;
      expect(o.length, ch).toBeGreaterThanOrEqual(p.length);
      if (o.length > p.length) decorated++;
    }
    expect(decorated).toBeGreaterThan(40);
    // Same x-height and minims: n is unchanged but for the hairline joining it onward.
    expect(ornate('n').lines.slice(0, 2)).toEqual(plain('n').lines);
    // Capitals keep their height (swashes reach about a nib above them).
    const b = bounds(ornate('ABC').lines);
    expect(b.maxY).toBeLessThan(7.5);
    expect(b.minY).toBeGreaterThan(-1.5);
    // Lines sit further apart, to leave room for the swashes.
    expect(ornate('A\nA').height).toBeGreaterThan(plain('A\nA').height);
    expect(layoutText('§', { font: 'blackletterOrnate', size: 7 }).lines).toEqual(
      ornate('?').lines,
    );
  });

  it('the Gothic: x-height 4 nib widths, capitals 6, sized from the nib by its own proportion', () => {
    expect(nibProportions('penGothic')).toEqual({ capNibs: 6, xNibs: 4 });
    expect(nibProportions('blackletter')).toEqual({ capNibs: 7, xNibs: 5 });
    expect(nibTextSize(3.8, 'penGothic')).toBeCloseTo(22.8);
    const caps = bounds(layoutText('HNE', { font: 'penGothic', size: 12 }).lines);
    expect(caps.minY).toBeCloseTo(0);
    expect(caps.maxY).toBeCloseTo(12);
    // x-height: 4 of the 6 nib widths, so n starts a third of the way down.
    expect(bounds(layoutText('nmu', { font: 'penGothic', size: 12 }).lines).minY).toBeCloseTo(4);
    const q = layoutText('?', { font: 'penGothic', size: 6 }).lines;
    for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!') {
      const t = layoutText(ch, { font: 'penGothic', size: 6 });
      expect(t.lines.length, ch).toBeGreaterThan(0);
      expect(t.lines, ch).not.toEqual(q);
    }
    // Its own letters, not the blackletter's.
    expect(layoutText('a', { font: 'penGothic', size: 6 }).lines).not.toEqual(
      layoutText('a', { font: 'blackletter', size: 6 }).lines,
    );
  });

  it('Rotunda: the Gothic proportions, with its own curved letters', () => {
    expect(nibProportions('rotunda')).toEqual({ capNibs: 6, xNibs: 4 });
    expect(nibTextSize(3.8, 'rotunda')).toBeCloseTo(22.8);
    const round = (t: string, size = 12) => layoutText(t, { font: 'rotunda', size });
    const caps = bounds(round('NE').lines);
    // Curved tops overshoot the cap line a little, as round letters do.
    expect(caps.minY).toBeGreaterThan(-0.5);
    expect(caps.minY).toBeLessThan(0.1);
    expect(caps.maxY).toBeGreaterThan(11.9);
    expect(caps.maxY).toBeLessThan(12.4);
    expect(bounds(round('nmu').lines).minY).toBeCloseTo(4, 0);
    const q = round('?', 6).lines;
    for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!') {
      const t = round(ch, 6);
      expect(t.lines.length, ch).toBeGreaterThan(0);
      expect(t.lines, ch).not.toEqual(q);
      if (/[a-z]/i.test(ch))
        expect(t.lines, ch).not.toEqual(layoutText(ch, { font: 'penGothic', size: 6 }).lines);
    }
    // Curves: a bowl is sampled into many short segments, not a few corners.
    const o = round('o', 6).lines;
    expect(Math.max(...o.map((l) => l.points.length))).toBeGreaterThan(20);
    // Figures are the Gothic's.
    expect(round('7', 6).lines).toEqual(layoutText('7', { font: 'penGothic', size: 6 }).lines);
  });

  it('a text item in blackletter becomes a layer', () => {
    const l = textLayer({
      id: 'b',
      text: 'Anno',
      font: 'blackletter',
      size: 21,
      lineSpacing: 1,
      letterSpacing: 0,
      align: 'left',
      x: 10,
      y: 20,
    });
    expect(bounds(l.strokes).minY).toBeCloseTo(20);
  });
});

describe('text layers in the pipeline', () => {
  const art = (): PlotDocument => {
    const l = createLayer('a', 'A');
    l.strokes.push({
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 50 },
      ],
      closed: false,
    });
    return { width: 100, height: 50, layers: [l], warnings: [] };
  };
  const item: TextItem = {
    id: 't1',
    text: 'HI',
    font: 'sans',
    size: 10,
    lineSpacing: 1,
    letterSpacing: 0,
    align: 'left',
    x: 30,
    y: 200,
  };
  const run = (doc: PlotDocument, transforms: ReturnType<typeof createStep>[] = []) =>
    processDocument({
      doc,
      page: defaultPageSetup(),
      bed: { width: 430, height: 297 },
      transforms,
    }).placed;

  it("stays where it was put, and doesn't change how the artwork fits", () => {
    const plain = run(art());
    const withText = run(withTexts(art(), [item]));
    expect(withText.layers[0]!.strokes).toEqual(plain.layers[0]!.strokes);
    const t = withText.layers.find((l) => l.text)!;
    expect(t.id).toBe('text-t1');
    const b = bounds(t.strokes);
    expect(b.minY).toBeCloseTo(200);
    expect(b.maxY).toBeCloseTo(210);
    expect(b.minX).toBeGreaterThanOrEqual(30);
  });

  it('transforms leave text alone', () => {
    const tiled = run(withTexts(art(), [item]), [createStep('tile')]);
    const t = tiled.layers.find((l) => l.text)!;
    expect(t.strokes).toEqual(textLayer(item).strokes);
    expect(tiled.layers[0]!.strokes.length).toBeGreaterThan(1); // the artwork was tiled
  });

  it('text that asks for the transforms is repeated around itself, in mm', () => {
    const moving = { ...item, useTransforms: true };
    const tiled = run(withTexts(art(), [moving]), [createStep('tile')]);
    const t = tiled.layers.find((l) => l.text)!;
    const one = textLayer(moving).strokes;
    expect(t.strokes).toHaveLength(one.length * 16); // 4 × 4 tiles
    // The first tile is where the text was put; the rest repeat it to the right and below.
    const b = bounds(t.strokes);
    const b1 = bounds(one);
    expect(b.minX).toBeCloseTo(b1.minX);
    expect(b.minY).toBeCloseTo(b1.minY);
    expect(b.maxX - b.minX).toBeCloseTo(4 * (b1.maxX - b1.minX));
    // The artwork is tiled on its own, as before.
    const plain = run(art(), [createStep('tile')]);
    expect(tiled.layers[0]!.strokes).toEqual(plain.layers[0]!.strokes);
  });

  it('with no artwork, text that asks for the transforms still gets them', () => {
    const doc: PlotDocument = { width: 0, height: 0, layers: [], warnings: [] };
    const moving = { ...item, useTransforms: true };
    const t = run(withTexts(doc, [moving]), [createStep('tile')]).layers.find((l) => l.text)!;
    expect(t.strokes).toHaveLength(textLayer(moving).strokes.length * 16);
  });

  it('withTexts replaces the text layers, keeping the artwork', () => {
    const doc = withTexts(withTexts(art(), [item]), [{ ...item, id: 't2' }]);
    expect(doc.layers.map((l) => l.id)).toEqual(['a', 'text-t2']);
  });
});

describe('Thread, a connected font', () => {
  const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const ALL = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

  it('is offered as a text style, with every printable character', () => {
    expect(TEXT_FONTS.find((f) => f.id === 'thread')?.name).toBe('Thread (connected)');
    expect(threadGlyph('?')).toBeDefined();
    for (const ch of ALL) expect(threadGlyph(ch), ch).toBeDefined();
    expect(threadGlyph('§')).toBeUndefined();
  });

  it('each glyph is drawn from (0, 0) to (advance, 0); letters and figures in one stroke', () => {
    for (const ch of ALL) {
      const g = threadGlyph(ch)!;
      const main = g.strokes[0]!;
      expect(main[0], ch).toEqual({ x: 0, y: 0 });
      expect(main[main.length - 1]!.x, ch).toBeCloseTo(g.advance, 9);
      expect(main[main.length - 1]!.y, ch).toBeCloseTo(0, 9);
      if (ALNUM.includes(ch)) expect(g.strokes, ch).toHaveLength(1);
    }
  });

  it('capitals are the given size; a line of letters is one stroke', () => {
    const t = layoutText('HELLO WORLD', { font: 'thread', size: 7 });
    expect(t.lines).toHaveLength(1);
    const b = bounds(t.lines);
    expect(b.minY).toBeCloseTo(0);
    expect(b.maxY).toBeCloseTo(7);
    const row = t.lines[0]!.points;
    expect(row[0]).toEqual({ x: 0, y: 7 });
    expect(row[row.length - 1]!.x).toBeCloseTo(t.width);
    // Ascenders reach a little above the capitals.
    expect(bounds(layoutText('Hello', { font: 'thread', size: 7 }).lines).minY).toBeCloseTo(-0.5);
  });

  it('one stroke per line, with letter spacing bridged along the baseline', () => {
    const t = layoutText('ab\ncd', { font: 'thread', size: 7, letterSpacing: 2 });
    expect(t.lines).toHaveLength(2);
    const plain = layoutText('ab', { font: 'thread', size: 7 });
    expect(layoutText('ab', { font: 'thread', size: 7, letterSpacing: 2 }).width).toBeCloseTo(
      plain.width + 2,
    );
  });

  it('floating marks are their own strokes', () => {
    // The colon's top dot and the quotes don't touch the baseline.
    expect(threadGlyph(':')!.strokes).toHaveLength(2);
    expect(threadGlyph('"')!.strokes).toHaveLength(3);
    expect(layoutText('a:b', { font: 'thread', size: 7 }).lines).toHaveLength(2);
  });
});

describe('Thread outline', () => {
  const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  it('is offered after Thread', () => {
    const ids = TEXT_FONTS.map((f) => f.id);
    expect(ids.indexOf('threadOutline')).toBe(ids.indexOf('thread') + 1);
    expect(TEXT_FONTS.find((f) => f.id === 'threadOutline')?.name).toBe(
      'Thread outline (connected)',
    );
  });

  it('a line of letters and figures is one closed outline, each letter too', () => {
    const all = layoutText(ALNUM, { font: 'threadOutline', size: 7 });
    expect(all.lines).toHaveLength(1);
    expect(all.lines[0]!.closed).toBe(true);
    for (const ch of ALNUM)
      expect(layoutText(ch, { font: 'threadOutline', size: 7 }).lines, ch).toHaveLength(1);
    expect(layoutText('ab\ncd', { font: 'threadOutline', size: 7 }).lines).toHaveLength(2);
  });

  it('the band is about 6% of the capital height wide, around the strokes', () => {
    const size = 14;
    const t = layoutText('I', { font: 'threadOutline', size });
    const b = bounds(t.lines);
    const w = (0.42 / 7) * size;
    // The I's stem (7 tall) on its stretch of baseline, grown by half the band all round.
    expect(b.minY).toBeCloseTo(-w / 2, 1);
    expect(b.maxY).toBeCloseTo(size + w / 2, 1);
    // The ends of the baseline are round, half a band past the line's ends.
    expect(b.minX).toBeCloseTo(-w / 2, 1);
    expect(b.maxX).toBeCloseTo(t.width + w / 2, 1);
  });

  it('loops are opened, but never the baseline', () => {
    // o: the bowl is cut back from where it meets the baseline; the baseline stays whole.
    const g = threadOutlineGlyph('o')!;
    const onBase = g.strokes.filter((l) => l.every((p) => Math.abs(p.y) < 1e-9));
    const covered = onBase.reduce((s, l) => s + Math.abs(l[l.length - 1]!.x - l[0]!.x), 0);
    expect(covered).toBeCloseTo(g.advance);
    // The bowl's lines don't close: their ends stay apart.
    const bowl = g.strokes.filter((l) => !onBase.includes(l));
    const ends = bowl.flatMap((l) => [l[0]!, l[l.length - 1]!]);
    const shared = (p: { x: number; y: number }) =>
      ends.filter((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6).length;
    expect(ends.some((p) => shared(p) === 1 && Math.abs(p.y) > 0.5)).toBe(true);
  });

  it('weight sets the band width, as a share of the capital height', () => {
    const size = 20;
    const thin = bounds(layoutText('I', { font: 'threadOutline', size, outlineWeight: 3 }).lines);
    const bold = bounds(layoutText('I', { font: 'threadOutline', size, outlineWeight: 15 }).lines);
    // Half the band sticks out above the I's stem: 0.3 mm thin, 1.5 mm bold.
    expect(thin.minY).toBeCloseTo(-0.3, 1);
    expect(bold.minY).toBeCloseTo(-1.5, 1);
    // The default is 6%.
    expect(layoutText('Hi', { font: 'threadOutline', size, outlineWeight: 6 }).lines).toEqual(
      layoutText('Hi', { font: 'threadOutline', size }).lines,
    );
    // Heavier bands still give one outline per line: the gaps grow with the band.
    expect(
      layoutText('hello plotter', { font: 'threadOutline', size, outlineWeight: 15 }).lines,
    ).toHaveLength(1);
  });

  it('noise moves the band about, the same way every time', () => {
    const plain = layoutText('hello', { font: 'threadOutline', size: 10 });
    expect(layoutText('hello', { font: 'threadOutline', size: 10, outlineNoise: 0 }).lines).toEqual(
      plain.lines,
    );
    const a = layoutText('hello', { font: 'threadOutline', size: 10, outlineNoise: 8 });
    expect(a.lines).not.toEqual(plain.lines);
    expect(layoutText('hello', { font: 'threadOutline', size: 10, outlineNoise: 8 }).lines).toEqual(
      a.lines,
    );
    // It stays near the letters: within about the noise amount (0.8 mm) of the clean bounds.
    const p = bounds(plain.lines);
    const q = bounds(a.lines);
    for (const k of ['minX', 'maxX', 'minY', 'maxY'] as const)
      expect(Math.abs(q[k] - p[k])).toBeLessThan(0.8);
  });

  it("heavy weights don't lose parts of letters, only short gaps", () => {
    const length = (g: ReturnType<typeof threadOutlineGlyph>) =>
      g!.strokes.reduce(
        (sum, l) =>
          sum +
          l.reduce((t, p, i) => (i ? t + Math.hypot(p.x - l[i - 1]!.x, p.y - l[i - 1]!.y) : t), 0),
        0,
      );
    for (const ch of ALNUM) {
      // At a thin weight (1%) hardly anything is cut: about the whole letter.
      const whole = length(threadOutlineGlyph(ch, 0.07));
      for (const weight of [6, 12, 18, 24, 30]) {
        const w = (weight / 100) * 7;
        // Room on each side grows with the band, which adds baseline.
        const grow = 2 * Math.max(0, w * 0.55 + 0.4 - 0.6);
        // At most three loops a letter, each opened by at most two gaps (1.5 bands each).
        const lost = whole + grow - length(threadOutlineGlyph(ch, w));
        expect(lost, `${ch} at ${weight}%`).toBeLessThanOrEqual(3 * 2 * 1.5 * w + 1e-6);
      }
    }
  });

  it('up to 18% every letter and figure is still one outline', () => {
    for (const weight of [3, 12, 18])
      for (const ch of ALNUM)
        expect(
          layoutText(ch, { font: 'threadOutline', size: 7, outlineWeight: weight }).lines,
          `${ch} at ${weight}%`,
        ).toHaveLength(1);
  });

  it('"Text" at 18% keeps its e and x whole', () => {
    // The reported case: the e's bowl and the x's legs went missing.
    const t = layoutText('Text', { font: 'threadOutline', size: 20, outlineWeight: 18 });
    const b = bounds(t.lines);
    const plain = bounds(layoutText('Text', { font: 'thread', size: 20 }).lines);
    expect(b.maxY).toBeGreaterThan(plain.maxY); // the band reaches below the baseline
    // The e's bowl reaches the x-height on the left of the e: something drawn there.
    const e = threadOutlineGlyph('e', 1.26)!;
    expect(e.strokes.some((l) => l.some((p) => p.y < -4.5))).toBe(true);
    // Both legs of the x reach the baseline.
    const x = threadOutlineGlyph('x', 1.26)!;
    const feet = x.strokes.flatMap((l) =>
      l.filter((p) => Math.abs(p.y) < 1e-6 && p.x > 0.5 && p.x < 5.5),
    );
    expect(feet.length).toBeGreaterThanOrEqual(2);
  });
});

describe('text as shapes', () => {
  const item: TextItem = {
    id: 's',
    text: 'Hob8',
    font: 'sans',
    size: 10,
    lineSpacing: 1,
    letterSpacing: 0,
    align: 'left',
    x: 20,
    y: 40,
    shapes: true,
  };

  it('gives every letter as a shape, with its counters as holes', () => {
    const { shapes } = layoutText('Hob8', { font: 'sans', size: 10, shapes: true });
    expect(shapes).toHaveLength(4);
    // H none, o one, b one, 8 two (in no particular order).
    expect(shapes!.map((p) => p.length - 1).sort()).toEqual([0, 1, 1, 2]);
  });

  it('works for every font', () => {
    for (const f of TEXT_FONTS) {
      const { shapes } = layoutText('ao', { font: f.id, size: 10, shapes: true });
      expect(shapes!.length, f.id).toBeGreaterThan(0);
      for (const part of shapes!) for (const r of part) expect(r.length, f.id).toBeGreaterThan(2);
    }
  });

  it('thickens the letters by the weight', () => {
    const w = (weight: number) => {
      const outlineWeight = Number.isNaN(weight) ? undefined : weight;
      const p = layoutText('l', { font: 'sans', size: 10, shapes: true, outlineWeight })
        .shapes![0]![0]!;
      return Math.max(...p.map((q) => q.x)) - Math.min(...p.map((q) => q.x));
    };
    expect(w(10)).toBeCloseTo(1, 1); // a 1 mm band along the l's stem
    expect(w(20)).toBeCloseTo(2, 1);
    expect(w(NaN)).toBeCloseTo(w(15)); // 15% by default
  });

  it('Thread outline: the shape is its outline', () => {
    const t = layoutText('Hob', { font: 'threadOutline', size: 10, shapes: true });
    expect(t.shapes!.flat()).toHaveLength(t.lines.length);
  });

  it('a text layer with shapes is fills, drawn with outlines, and no strokes', () => {
    const l = textLayer(item);
    expect(l.strokes).toHaveLength(0);
    expect(l.fills).toHaveLength(4);
    expect(l.settings.drawOutline).toBe(true);
    // Placed on the paper like the strokes.
    const ys = l.fills.flatMap((f) => f.outer.flat().map((p) => p.y));
    expect(Math.min(...ys)).toBeGreaterThan(38);
    expect(Math.max(...ys)).toBeLessThan(52);
  });

  it('fills the letters through the pipeline', () => {
    const empty: PlotDocument = { width: 0, height: 0, layers: [], warnings: [] };
    const doc = withTexts(empty, [item]);
    doc.layers[0]!.settings.fill = { ...defaultFillSettings(), type: 'lines', spacing: 0.4 };
    const r = processDocument({
      doc,
      page: defaultPageSetup(),
      bed: { width: 430, height: 297 },
      transforms: [],
    });
    const paths = r.toolpath.layers.flatMap((t) => t.paths);
    // Outlines (4 outers + 4 holes) and many hatch lines.
    expect(paths.length).toBeGreaterThan(30);
  });

  it('noise moves the shapes, the same way every time', () => {
    const a = layoutText('o', { font: 'sans', size: 10, shapes: true, outlineNoise: 10 });
    const b = layoutText('o', { font: 'sans', size: 10, shapes: true, outlineNoise: 10 });
    const c = layoutText('o', { font: 'sans', size: 10, shapes: true });
    expect(a.shapes).toEqual(b.shapes);
    expect(a.shapes).not.toEqual(c.shapes);
  });
});

describe('Thread gothic', () => {
  const area = (r: { x: number; y: number }[]) =>
    r.reduce((a, p, i) => {
      const q = r[(i + 1) % r.length]!;
      return a + p.x * q.y - q.x * p.y;
    }, 0) / 2;
  const outers = (ls: Polyline[]) => ls.filter((l) => area(l.points) > 0);

  it('is offered after Thread outline', () => {
    const ids = TEXT_FONTS.map((f) => f.id);
    expect(ids.indexOf('threadGothic')).toBe(ids.indexOf('threadOutline') + 1);
    expect(TEXT_FONTS.find((f) => f.id === 'threadGothic')?.name).toBe(
      'Thread gothic outline (connected)',
    );
  });

  it('every character it has gives closed outlines', () => {
    for (const ch of GOTHIC_CHARS.replace(' ', '')) {
      const t = layoutText(ch, { font: 'threadGothic', size: 7 });
      expect(t.lines.length, ch).toBeGreaterThan(0);
      expect(
        t.lines.every((l) => l.closed),
        ch,
      ).toBe(true);
    }
  });

  it('the thread joins the letters of a line into one outline', () => {
    // Lowercase without dots: one outer ring per line, its counters inside it.
    const t = layoutText('hamburgefonts\nwave', { font: 'threadGothic', size: 10 });
    expect(outers(t.lines)).toHaveLength(2);
    expect(t.lines.length).toBeGreaterThan(2);
    // With capitals, the ornaments float, but the main outline still spans the line.
    const caps = layoutText('Gothic Thread', { font: 'threadGothic', size: 10 });
    const widest = Math.max(
      ...outers(caps.lines).map((l) => {
        const b = bounds([l]);
        return b.maxX - b.minX;
      }),
    );
    expect(widest).toBeGreaterThan(caps.width * 0.95);
  });

  it('counters that open onto the baseline stay open: an n has no hole', () => {
    const n = layoutText('n', { font: 'threadGothic', size: 10 }).lines;
    expect(n).toHaveLength(1);
    // An o keeps its counter.
    expect(layoutText('o', { font: 'threadGothic', size: 10 }).lines).toHaveLength(2);
  });

  it('weight is the nib width: heavier text is wider, 14% by default', () => {
    const size = 10;
    const w = (outlineWeight?: number) =>
      layoutText('minimum', { font: 'threadGothic', size, outlineWeight }).width;
    expect(w(20)).toBeGreaterThan(w(14));
    expect(w(14)).toBeGreaterThan(w(8));
    expect(layoutText('Hi', { font: 'threadGothic', size, outlineWeight: 14 }).lines).toEqual(
      layoutText('Hi', { font: 'threadGothic', size }).lines,
    );
  });

  it('noise moves the letters about, the same way every time', () => {
    const plain = layoutText('hello', { font: 'threadGothic', size: 10 });
    const a = layoutText('hello', { font: 'threadGothic', size: 10, outlineNoise: 8 });
    expect(a.lines).not.toEqual(plain.lines);
    expect(layoutText('hello', { font: 'threadGothic', size: 10, outlineNoise: 8 }).lines).toEqual(
      a.lines,
    );
  });

  it('thread weight grows the thread into a bar under the line, still one outline', () => {
    const size = 10;
    const bar = layoutText('minimum', { font: 'threadGothic', size, threadWeight: 10 });
    // 10% of 10 mm: the bar reaches 1 mm below the thread, which runs along the baseline (y =
    // size, the capitals' top at 0) and is a hairline thick.
    const below = bounds(bar.lines).maxY - size;
    expect(below).toBeGreaterThan(1);
    expect(below).toBeLessThan(1.15);
    expect(outers(bar.lines.filter((l) => bounds([l]).maxY > size))).toHaveLength(1);
    // Thread outline too; 0 is no bar.
    const t = (threadWeight?: number) =>
      layoutText('Hi', { font: 'threadOutline', size, threadWeight }).lines;
    expect(t(0)).toEqual(t());
    expect(bounds(t(10)).maxY).toBeGreaterThan(bounds(t()).maxY + 0.9);
    expect(t(10)).toHaveLength(1);
  });

  it('filled, the outlines are the shapes', () => {
    const t = layoutText('Bog', { font: 'threadGothic', size: 10, shapes: true });
    expect(t.shapes!.flat()).toHaveLength(t.lines.length);
  });
});

describe('noise on every font', () => {
  it('moves the strokes of pen fonts, the same way every time', () => {
    for (const font of ['sans', 'thread', 'blackletter'] as const) {
      const plain = layoutText('hello', { font, size: 10 });
      const a = layoutText('hello', { font, size: 10, outlineNoise: 6 });
      expect(a.lines, font).not.toEqual(plain.lines);
      expect(a.lines).toHaveLength(plain.lines.length);
      expect(layoutText('hello', { font, size: 10, outlineNoise: 6 }).lines).toEqual(a.lines);
      const p = bounds(plain.lines);
      const q = bounds(a.lines);
      for (const k of ['minX', 'maxX', 'minY', 'maxY'] as const)
        expect(Math.abs(q[k] - p[k]), font).toBeLessThan(0.8);
    }
  });
});
