import type { Vec2 } from '../geometry/vec2';
import { createLayer, type Layer, type Polyline, type TextItem } from '../model';
import { BLACKLETTER_CAP_NIBS, blackletterGlyph, type StrokeGlyph } from './blackletter';
import { ornateGlyph } from './blackletter-ornate';
import { PEN_GOTHIC_CAP_NIBS, PEN_GOTHIC_X_NIBS, penGothicGlyph } from './pen-gothic';
import { ROTUNDA_CAP_NIBS, ROTUNDA_X_NIBS, rotundaGlyph } from './rotunda';
import { HERSHEY_DATA } from './hershey-data';
import { HERSHEY_EXTRAS } from './hershey-extras';
import { normalizeShape, strokeOutline, unionShapes, type Shape } from '../geometry/polygon';
import { wobble } from '../geometry/wobble';
import { THREAD_CAP, THREAD_OUTLINE_WIDTH, threadGlyph, threadOutlineGlyph } from './thread';
import {
  GOTHIC_CAP,
  gothicGlyph,
  gothicHairline,
  gothicShape,
  type GothicGlyph,
} from './thread-gothic';

/**
 * LATER-6: single-stroke text in the Hershey fonts, and gothic hands drawn for a parallel pen.
 * Text becomes plain lines in mm, so it plots cleanly (one pen pass per stroke, no outlines to
 * fill).
 */

export type HersheyFont = keyof typeof HERSHEY_DATA;
export const HERSHEY_FONTS: { id: HersheyFont; name: string }[] = (
  Object.keys(HERSHEY_DATA) as HersheyFont[]
).map((id) => ({ id, name: HERSHEY_DATA[id].name }));

/**
 * Fonts drawn for a broad-edge (parallel) pen, with their glyphs, in nib widths: capital
 * height, x-height and line height.
 */
const NIB_FONTS = {
  blackletter: {
    name: 'Blackletter (parallel pen)',
    glyph: blackletterGlyph,
    capNibs: BLACKLETTER_CAP_NIBS,
    xNibs: 5,
    lineHeight: 11,
  },
  blackletterOrnate: {
    name: 'Blackletter ornate (parallel pen)',
    glyph: ornateGlyph,
    capNibs: BLACKLETTER_CAP_NIBS,
    xNibs: 5,
    // Swashes reach about a nib above the capitals and below the descenders.
    lineHeight: 12.5,
  },
  penGothic: {
    name: 'Gothic (parallel pen)',
    glyph: penGothicGlyph,
    capNibs: PEN_GOTHIC_CAP_NIBS,
    xNibs: PEN_GOTHIC_X_NIBS,
    lineHeight: 10,
  },
  rotunda: {
    name: 'Rotunda (parallel pen)',
    glyph: rotundaGlyph,
    capNibs: ROTUNDA_CAP_NIBS,
    xNibs: ROTUNDA_X_NIBS,
    // Tails and the Q's swash reach a little below the descenders.
    lineHeight: 10.5,
  },
} satisfies Record<
  string,
  {
    name: string;
    glyph: (ch: string) => StrokeGlyph | undefined;
    capNibs: number;
    xNibs: number;
    lineHeight: number;
  }
>;
export type NibFont = keyof typeof NIB_FONTS;

/**
 * Connected fonts: every glyph's first stroke runs along the baseline from (0, 0) to
 * (advance, 0), so a line of text is drawn as one stroke. Units: capitals `capHeight` tall.
 * With `outline`, a line of text is instead the outline of a band that wide along the glyphs'
 * lines (their loops opened, so it's one shape). With `gothic`, it's the outline of a broad nib
 * swept along the letters (Thread gothic).
 */
const CONNECTED_FONTS: Record<
  'thread' | 'threadOutline' | 'threadGothic',
  {
    name: string;
    glyph: (ch: string) => StrokeGlyph | undefined;
    capHeight: number;
    lineHeight: number;
    /** Outline fonts: the glyph lines for a band `width` units wide, and the usual width. */
    outline?: { glyph: (ch: string, width: number) => StrokeGlyph | undefined; width: number };
    /** Thread gothic: outlined, drawn with a broad nib. */
    gothic?: true;
  }
> = {
  thread: {
    name: 'Thread (connected)',
    glyph: threadGlyph,
    capHeight: THREAD_CAP,
    lineHeight: 12.5,
  },
  threadOutline: {
    name: 'Thread outline (connected)',
    glyph: threadOutlineGlyph,
    capHeight: THREAD_CAP,
    lineHeight: 12.5,
    outline: { glyph: threadOutlineGlyph, width: THREAD_OUTLINE_WIDTH },
  },
  threadGothic: {
    name: 'Thread gothic outline (connected)',
    glyph: (ch) => gothicGlyph(ch),
    capHeight: GOTHIC_CAP,
    lineHeight: 12.5,
    gothic: true,
  },
};
export type ConnectedFont = keyof typeof CONNECTED_FONTS;
export const isConnectedFont = (f: string): f is ConnectedFont => Object.hasOwn(CONNECTED_FONTS, f);
export const isNibFont = (f: string): f is NibFont => Object.hasOwn(NIB_FONTS, f);

/** Every text style: the Hershey fonts, the connected ones, then the ones for a parallel pen. */
export type TextFont = HersheyFont | ConnectedFont | NibFont;
export const TEXT_FONTS: { id: TextFont; name: string; nib?: true }[] = [
  ...HERSHEY_FONTS,
  ...(Object.keys(CONNECTED_FONTS) as ConnectedFont[]).map((id) => ({
    id,
    name: CONNECTED_FONTS[id].name,
  })),
  ...(Object.keys(NIB_FONTS) as NibFont[]).map((id) => ({
    id,
    name: NIB_FONTS[id].name,
    nib: true as const,
  })),
];
export const isTextFont = (f: string): f is TextFont =>
  f in HERSHEY_DATA || isNibFont(f) || isConnectedFont(f);

/** A nib font's capital height and x-height, in nib widths (7 and 5 for the blackletters). */
export const nibProportions = (font: NibFont) => ({
  capNibs: NIB_FONTS[font].capNibs,
  xNibs: NIB_FONTS[font].xNibs,
});

/**
 * The size (capital height, mm) at which a nib font's strokes match a nib `width` mm wide: for
 * the blackletters capitals 7 nib widths tall, for the Gothic 6.
 */
export const nibTextSize = (width: number, font: NibFont = 'blackletter') =>
  width * NIB_FONTS[font].capNibs;

export type TextAlign = 'left' | 'center' | 'right';

export type TextOptions = {
  font: TextFont;
  /** Height of capital letters, mm. */
  size: number;
  /** Distance between lines, as a multiple of the font's normal line height. */
  lineSpacing?: number;
  /** Extra space between letters, mm. */
  letterSpacing?: number;
  align?: TextAlign;
  /** Outline fonts: the band's width, % of the capital height (6 by default). */
  outlineWeight?: number;
  /** How far smooth noise moves the letters about, % of the capital height. */
  outlineNoise?: number;
  /** Outline fonts: a bar this thick (% of the capital height) under each line, from the baseline down. */
  threadWeight?: number;
  /**
   * Also give the letters as closed shapes (`TextLayout.shapes`), to be filled. Thread
   * outline's are its outline; other fonts are thickened into a band `outlineWeight` % of the
   * capital height wide (15 by default), moved about by `outlineNoise`.
   */
  shapes?: boolean;
};

/** The default band width for letters filled as shapes (fonts other than Thread outline). */
export const DEFAULT_SHAPE_WEIGHT = 15;

/** Whether `p` is inside `ring` (even-odd). */
function insideRing(p: Vec2, ring: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

/**
 * Closed rings that don't cross, grouped into parts: each outer ring with the holes directly
 * inside it (an o: its outside and its counter). Nesting decides, not winding: a ring inside an
 * even number of others is an outer one.
 */
export function ringParts(rings: Vec2[][]): Vec2[][][] {
  const area = rings.map((r) => Math.abs(ringArea(r)));
  const parents = rings.map((r, i) =>
    rings
      .map((_, j) => j)
      .filter((j) => j !== i && area[j]! > area[i]! && insideRing(r[0]!, rings[j]!)),
  );
  const parts = new Map<number, Vec2[][]>();
  rings.forEach((r, i) => {
    if (parents[i]!.length % 2 === 0) parts.set(i, [r, ...(parts.get(i)?.slice(1) ?? [])]);
  });
  rings.forEach((r, i) => {
    if (parents[i]!.length % 2 === 0) return;
    // A hole belongs to the smallest outer ring around it.
    const owner = parents[i]!.reduce((m, j) => (area[j]! < area[m]! ? j : m));
    parts.get(owner)?.push(r);
  });
  return [...parts.values()];
}

/** Signed area of a ring: positive for outer rings, negative for holes (Clipper's winding). */
function ringArea(ring: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!;
    const q = ring[(i + 1) % ring.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** The default outline weight, % of the capital height. */
export const DEFAULT_OUTLINE_WEIGHT = 6;
/** Thread gothic's default weight: the nib's width, % of the capital height. */
export const DEFAULT_GOTHIC_WEIGHT = 14;

/** Fonts drawn as outlines (Thread outline, Thread gothic): their weight sets the outline. */
export const isOutlineFont = (font: string): boolean =>
  isConnectedFont(font) && !!(CONNECTED_FONTS[font].outline || CONNECTED_FONTS[font].gothic);

/** The weight a text has when it's not set, % of the capital height. */
export const defaultWeight = (font: string): number =>
  font === 'threadGothic'
    ? DEFAULT_GOTHIC_WEIGHT
    : isOutlineFont(font)
      ? DEFAULT_OUTLINE_WEIGHT
      : DEFAULT_SHAPE_WEIGHT;

/** A font's units: where capitals start above the baseline, their height and line height. */
type Metrics = { capTop: number; capHeight: number; lineHeight: number };
/** Hershey: capitals run from −12 to the baseline at 9; the fonts span about −16 to 16. */
const HERSHEY_METRICS: Metrics = { capTop: -12, capHeight: 21, lineHeight: 32 };
/** Nib fonts, in nib widths: capitals from −capNibs to the baseline at 0. */
const metricsOf = (font: TextFont): Metrics =>
  isConnectedFont(font)
    ? {
        capTop: -CONNECTED_FONTS[font].capHeight,
        capHeight: CONNECTED_FONTS[font].capHeight,
        lineHeight: CONNECTED_FONTS[font].lineHeight,
      }
    : isNibFont(font)
      ? {
          capTop: -NIB_FONTS[font].capNibs,
          capHeight: NIB_FONTS[font].capNibs,
          lineHeight: NIB_FONTS[font].lineHeight,
        }
      : HERSHEY_METRICS;

type Glyph = { advance: number; strokes: Vec2[][] };
const cache = new Map<string, Glyph>();

function glyph(font: TextFont, code: number): Glyph {
  if (isConnectedFont(font)) {
    const g = CONNECTED_FONTS[font].glyph;
    return g(String.fromCharCode(code)) ?? g('?')!;
  }
  if (isNibFont(font)) {
    const g = NIB_FONTS[font].glyph;
    return g(String.fromCharCode(code)) ?? g('?')!;
  }
  const key = `${font}:${code}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data: readonly string[] = HERSHEY_DATA[font].glyphs;
  const g = data[code - 32] ?? data['?'.charCodeAt(0) - 32]!;
  const v = (c: string) => c.charCodeAt(0) - 82; // 'R'
  const extra = HERSHEY_EXTRAS[font]?.[String.fromCharCode(code)];
  const left = v(g[0]!);
  const right = extra?.right ?? v(g[1]!);
  const strokes: Vec2[][] = [];
  let cur: Vec2[] = [];
  for (let i = 2; i + 1 < g.length; i += 2) {
    if (g[i] === ' ' && g[i + 1] === 'R') {
      if (cur.length > 1) strokes.push(cur);
      cur = [];
      continue;
    }
    cur.push({ x: v(g[i]!) - left, y: v(g[i + 1]!) });
  }
  if (cur.length > 1) strokes.push(cur);
  for (const st of extra?.strokes ?? []) strokes.push(st.map(([x, y]) => ({ x: x - left, y })));
  const out = { advance: right - left, strokes };
  cache.set(key, out);
  return out;
}

/** A character the fonts have (printable ASCII); accented letters lose their accents. */
function codeOf(ch: string): number {
  const c = ch.charCodeAt(0);
  if (c >= 32 && c <= 126) return c;
  if (ch === '\t') return 32;
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const b = base.charCodeAt(0);
  if (base.length === 1 && b >= 32 && b <= 126) return b;
  const similar: Record<string, string> = {
    '‘': "'",
    '’': "'",
    '“': '"',
    '”': '"',
    '–': '-',
    '—': '-',
    '…': '.',
    ß: 's',
    æ: 'a',
    œ: 'o',
    ø: 'o',
    Ø: 'O',
    Æ: 'A',
    Œ: 'O',
    '×': 'x',
    '•': '*',
  };
  return (similar[ch] ?? '?').charCodeAt(0);
}

export type TextLayout = {
  /** The text's strokes in mm; the first line's capitals start at y = 0, x = 0 at the left. */
  lines: Polyline[];
  /** With `shapes`: the letters as closed parts, each an outer ring and its holes, in mm. */
  shapes?: Vec2[][][];
  width: number;
  height: number;
};

/**
 * Lays text out in lines (on '\n'). Origin: the top of the first line's capitals, at the left of
 * the text block (each line is aligned within the widest one).
 */
export function layoutText(text: string, o: TextOptions): TextLayout {
  const m = metricsOf(o.font);
  const s = Math.max(o.size, 0.01) / m.capHeight;
  const gap = o.letterSpacing ?? 0;
  const lineH = m.lineHeight * s * (o.lineSpacing ?? 1);
  const rows = text.replace(/\r\n?/g, '\n').split('\n');
  const outline = isConnectedFont(o.font) ? CONNECTED_FONTS[o.font].outline : undefined;
  const gothic = isConnectedFont(o.font) && !!CONNECTED_FONTS[o.font].gothic;
  // Outline fonts: the band's (or nib's) width in units, from the weight (% of the capital
  // height).
  const bandW =
    (Math.min(Math.max(o.outlineWeight ?? defaultWeight(o.font), 1), 30) / 100) * m.capHeight;
  const gothicFor = (c: number) =>
    gothicGlyph(String.fromCharCode(c), bandW) ?? gothicGlyph('?', bandW)!;
  const glyphFor = (c: number) =>
    gothic
      ? gothicFor(c)
      : outline
        ? (outline.glyph(String.fromCharCode(c), bandW) ?? outline.glyph('?', bandW)!)
        : glyph(o.font, c);
  const measured = rows.map((row) => {
    const codes = [...row].map(codeOf);
    const chars = codes.map(glyphFor);
    const width =
      chars.reduce((w, g) => w + g.advance * s, 0) + Math.max(0, chars.length - 1) * gap;
    return { chars, width };
  });
  const width = Math.max(0, ...measured.map((m) => m.width));
  const lines: Polyline[] = [];
  const noise = Math.min(Math.max(o.outlineNoise ?? 0, 0), 30) / 100;
  const cap = m.capHeight * s;
  const roughen = (ls: Vec2[][]) => (noise > 0 ? wobble(ls, noise * cap, cap / 3, cap / 40) : ls);
  // Outline fonts: the thread grown into a bar under the row, from the baseline down.
  const barMm = (Math.min(Math.max(o.threadWeight ?? 0, 0), 30) / 100) * cap;
  /** Adds the bar to a row's outline: the row's thread (`thread` mm thick) grown downwards. */
  const withBar = (shape: Shape, x0: number, x1: number, base: number, thread: number): Shape => {
    if (!(barMm > 0) || !(x1 > x0)) return shape;
    // Over the thread's round ends, and from the thread's middle to barMm below its bottom.
    const h = thread / 2;
    const [ring] = roughen([
      [
        { x: x0 - h, y: base },
        { x: x1 + h, y: base },
        { x: x1 + h, y: base + h + barMm },
        { x: x0 - h, y: base + h + barMm },
        { x: x0 - h, y: base },
      ],
    ]);
    return unionShapes(shape, normalizeShape([ring!.slice(0, -1)]));
  };
  measured.forEach(({ chars, width: w }, r) => {
    let x = o.align === 'center' ? (width - w) / 2 : o.align === 'right' ? width - w : 0;
    // Capitals' top at the row's top (Hershey y −12 → 0).
    const top = r * lineH - m.capTop * s;
    const start = x;
    if (gothic) {
      // The nib along the letters, and the fine pen along their ornaments and the thread, which
      // runs along the baseline except under each letter.
      const at = (gx: number) => (p: Vec2) => ({ x: gx + p.x * s, y: top + p.y * s });
      let nib: Vec2[][] = [];
      let hair: Vec2[][] = [];
      let from = x;
      const thread = (to: number) => {
        if (to - from > 1e-9)
          hair.push([
            { x: from, y: top },
            { x: to, y: top },
          ]);
      };
      for (const g of chars as GothicGlyph[]) {
        nib.push(...g.nib.map((l) => l.map(at(x))));
        hair.push(...g.hair.map((l) => l.map(at(x))));
        if (g.bare) {
          thread(x + g.bare[0] * s);
          from = Math.max(from, x + g.bare[1] * s);
        }
        x += g.advance * s + gap;
      }
      thread(x - gap);
      nib = roughen(nib);
      hair = roughen(hair);
      const width = bandW * s;
      const shape = withBar(
        gothicShape(nib, hair, width),
        start,
        x - gap,
        top,
        gothicHairline(width),
      );
      for (const ring of shape) {
        if (ringArea(ring) < 0 && -ringArea(ring) < (width * width) / 4) continue;
        lines.push({ points: ring, closed: true });
      }
      return;
    }
    if (outline) {
      // The outline of a band along every glyph's lines and the baseline under the row.
      let band: Vec2[][] = [];
      for (const g of chars) {
        for (const st of g.strokes)
          band.push(st.map((p) => ({ x: x + p.x * s, y: top + p.y * s })));
        x += g.advance * s + gap;
      }
      if (chars.length)
        band.push([
          { x: start, y: top },
          { x: x - gap, y: top },
        ]);
      band = roughen(band);
      const width = bandW * s;
      const shape = withBar(
        strokeOutline(band, width, Math.min(0.01, width * 0.02)),
        start,
        x - gap,
        top,
        width,
      );
      for (const ring of shape) {
        // A pinhole left inside a small loop (the ring on an i at a heavy weight): too small to
        // draw, so the band is solid there.
        if (ringArea(ring) < 0 && -ringArea(ring) < width * width) continue;
        lines.push({ points: ring, closed: true });
      }
      return;
    }
    if (isConnectedFont(o.font)) {
      // One stroke along the row: each glyph's first stroke picks up where the last one ended.
      const row: Vec2[] = [];
      for (const g of chars) {
        const [main, ...marks] = g.strokes;
        for (const p of main ?? []) {
          const q = { x: x + p.x * s, y: top + p.y * s };
          const last = row[row.length - 1];
          if (!last || Math.hypot(last.x - q.x, last.y - q.y) > 1e-9) row.push(q);
        }
        for (const st of marks)
          lines.push({
            points: st.map((p) => ({ x: x + p.x * s, y: top + p.y * s })),
            closed: false,
          });
        x += g.advance * s + gap;
      }
      if (row.length > 1) lines.push({ points: row, closed: false });
      return;
    }
    for (const g of chars) {
      for (const st of g.strokes)
        lines.push({
          points: st.map((p) => ({ x: x + p.x * s, y: top + p.y * s })),
          closed: false,
        });
      x += g.advance * s + gap;
    }
  });
  const height = rows.length ? (rows.length - 1) * lineH + o.size : 0;
  // Pen-drawn fonts: noise moves the strokes themselves.
  if (noise > 0 && !outline && !gothic) {
    const moved = roughen(lines.map((l) => l.points));
    lines.forEach((l, i) => (l.points = moved[i]!));
  }
  if (!o.shapes) return { lines, width, height };
  if (outline || gothic)
    return { lines, width, height, shapes: ringParts(lines.map((l) => l.points)) };
  // A band along the lines: its outline is the letters' shape.
  const band = Math.min(Math.max(o.outlineWeight ?? DEFAULT_SHAPE_WEIGHT, 1), 30) / 100;
  const bandMm = band * o.size;
  const along = lines.map((l) => (l.closed ? [...l.points, l.points[0]!] : l.points));
  const rings = strokeOutline(along, bandMm, Math.min(0.01, bandMm * 0.02)).filter(
    // Pinholes the band almost closes are drawn solid.
    (r) => ringArea(r) > 0 || -ringArea(r) >= bandMm * bandMm,
  );
  return { lines, width, height, shapes: ringParts(rings) };
}

/** The layer for a text item: its strokes on the paper. Layer id: `text-<item id>`. */
export function textLayer(item: TextItem): Layer {
  const { lines, shapes } = layoutText(item.text, {
    font: isTextFont(item.font) ? item.font : 'sans',
    size: item.size,
    lineSpacing: item.lineSpacing,
    letterSpacing: item.letterSpacing,
    align: item.align,
    outlineWeight: item.outlineWeight,
    outlineNoise: item.outlineNoise,
    threadWeight: item.threadWeight,
    shapes: item.shapes,
  });
  const first = item.text.split('\n')[0]!.trim();
  const name = first.length > 24 ? `${first.slice(0, 23)}…` : first || 'Text';
  const layer = createLayer(`text-${item.id}`, `“${name}”`, '#000000');
  const move = (p: Vec2) => ({ x: p.x + item.x, y: p.y + item.y });
  if (shapes) {
    // The letters as filled shapes, one region per part; their outlines are the layer's
    // "draw outlines", on by default.
    layer.fills = shapes.map((part) => ({
      outer: part.map((r) => r.map(move)),
      fillRule: 'evenodd' as const,
      color: '#000000',
    }));
    layer.settings.drawOutline = true;
  } else layer.strokes = lines.map((l) => ({ ...l, points: l.points.map(move) }));
  layer.text = item;
  return layer;
}

/** The document with its text layers replaced by those of `texts` (after the artwork's). */
export function withTexts<T extends { layers: Layer[] }>(doc: T, texts: readonly TextItem[]): T {
  return { ...doc, layers: [...doc.layers.filter((l) => !l.text), ...texts.map(textLayer)] };
}
