import type { Vec2 } from '../geometry/vec2';
import type { StrokeGlyph } from './blackletter';
import { openLoops, routeStrokes } from './route';

/**
 * Thread: a monoline sans whose letters all stand on one line along the baseline, so a whole
 * line of text is drawn as one continuous stroke. Each letter is drawn as a plain skeleton; the
 * stroke for it is routed from where the baseline comes in on the left to where it leaves on the
 * right, going back over lines where it must. Letters and digits are always joined to the line;
 * marks that float (quotes, dashes, the top dot of a colon) are separate strokes.
 *
 * Units, y down: baseline 0, x-height −5, capitals −7, ascenders −7.5, descenders +2.5.
 */

export const THREAD_CAP = 7;
/** Space on each side of a letter's body, along the baseline. */
const SIDE = 0.6;

const X = -5;
const C = -7;
const A = -7.5;
const D = 2.5;

type Line = Vec2[];
const L = (...pts: [number, number][]): Line => pts.map(([x, y]) => ({ x, y }));

/** Arc degrees step: arcs get a point on every multiple, so their tops and bottoms are exact. */
const ARC_STEP = 5;
const rad = (deg: number) => (deg * Math.PI) / 180;
/** The point at `deg` degrees (0 right, 90 down) on an ellipse. */
const at = (cx: number, cy: number, rx: number, ry: number, deg: number): Vec2 => {
  // Exact at the quarter turns, so they land on lines they touch.
  const q = (((deg % 360) + 360) % 360) / 90;
  if (Number.isInteger(q)) {
    const [c, s] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][q]!;
    return { x: cx + rx * c!, y: cy + ry * s! };
  }
  return { x: cx + rx * Math.cos(rad(deg)), y: cy + ry * Math.sin(rad(deg)) };
};
/** An elliptical arc from `a0` to `a1` degrees (either way round), as a line. */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Line => {
  const pts: Line = [at(cx, cy, rx, ry, a0)];
  const dir = a1 > a0 ? 1 : -1;
  let a =
    dir > 0 ? Math.floor(a0 / ARC_STEP + 1) * ARC_STEP : Math.ceil(a0 / ARC_STEP - 1) * ARC_STEP;
  for (; dir > 0 ? a < a1 - 1e-9 : a > a1 + 1e-9; a += dir * ARC_STEP)
    pts.push(at(cx, cy, rx, ry, a));
  pts.push(at(cx, cy, rx, ry, a1));
  return pts;
};
const ellipse = (cx: number, cy: number, rx: number, ry: number) => arc(cx, cy, rx, ry, 0, 360);
/** A cubic Bézier curve from p0 to p3, as a line. */
const bez = (
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  n = 24,
): Line =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
    return {
      x: k[0] * p0[0] + k[1] * p1[0] + k[2] * p2[0] + k[3] * p3[0],
      y: k[0] * p0[1] + k[1] * p1[1] + k[2] * p2[1] + k[3] * p3[1],
    };
  });
/** A point a share t of the way from a to b. */
const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
/** The point on a–b at height y. */
const atY = (a: [number, number], b: [number, number], y: number) =>
  lerp(a, b, (y - a[1]) / (b[1] - a[1]));
const pt = (p: Vec2): [number, number] => [p.x, p.y];
/** A dot: a small circle sitting with its bottom at (x, y). */
const dot = (x: number, y: number, r = 0.35) => ellipse(x, y - r, r, r);

type Def = { w: number; lines: Line[] };
const g = (w: number, ...lines: Line[]): Def => ({ w, lines });

/** Lowercase bowl: an o 4 wide sitting on the baseline, its left edge at x. */
const bowl = (x = 0) => ellipse(x + 2, -2.5, 2, 2.5);
/** The arch of n, h, m: from a stem at x1 over to a stem at x2, coming down to y = 0. */
const arch = (x1: number, x2: number, top = X): Line[] => {
  const r = (x2 - x1) / 2;
  const cy = top + 2;
  return [arc(x1 + r, cy, r, 2, 180, 360), L([x2, cy], [x2, 0])];
};

const DEFS: Record<string, Def> = {
  ' ': g(1.5),
  // Lowercase.
  a: g(4, bowl(), L([4, X], [4, 0])),
  b: g(4, L([0, A], [0, 0]), bowl()),
  c: g(3.9, arc(2, -2.5, 2, 2.5, -40, -320)),
  d: g(4, bowl(), L([4, A], [4, 0])),
  e: g(4, L([0, -2.5], [4, -2.5]), arc(2, -2.5, 2, 2.5, 0, -320)),
  f: g(2.8, L([1, 0], [1, -6]), arc(2.3, -6, 1.3, 1.5, 180, 300), L([0, X], [2.6, X])),
  g: g(4, bowl(), L([4, X], [4, 0.8]), arc(2, 0.8, 2, 1.7, 0, 150)),
  h: g(4, L([0, A], [0, 0]), ...arch(0, 4)),
  i: g(0.6, L([0.3, 0], [0.3, X]), L([0.3, X], [0.3, -5.6]), ellipse(0.3, -6.15, 0.55, 0.55)),
  j: g(
    1.8,
    L([1.8, X], [1.8, 1.2]),
    arc(0.6, 1.2, 1.2, 1.3, 0, 150),
    L([1.8, X], [1.8, -5.6]),
    ellipse(1.8, -6.15, 0.55, 0.55),
  ),
  k: g(3.4, L([0, A], [0, 0]), L([3.2, X], [0, -1.8]), L(atY([3.2, X], [0, -1.8], -3), [3.4, 0])),
  l: g(0.6, L([0.3, A], [0.3, 0])),
  m: g(6, L([0, X], [0, 0]), ...arch(0, 3), ...arch(3, 6)),
  n: g(4, L([0, X], [0, 0]), ...arch(0, 4)),
  o: g(4, bowl()),
  p: g(4, L([0, X], [0, D]), bowl()),
  q: g(4, bowl(), L([4, X], [4, D])),
  r: g(3, L([0, X], [0, 0]), arc(2.3, -3, 2.3, 2, 180, 305)),
  s: g(3.8, arc(1.9, -3.75, 1.7, 1.25, -25, -270), arc(1.9, -1.25, 1.9, 1.25, -90, 155)),
  t: g(2.6, L([1, -6.5], [1, 0]), L([0, X], [2.6, X])),
  u: g(4, L([0, X], [0, -2]), arc(2, -2, 2, 2, 180, 0), L([4, X], [4, 0])),
  v: g(4.2, L([0, X], [2.1, 0], [4.2, X])),
  w: g(6.4, L([0, X], [1.6, 0], [3.2, -4], [4.8, 0], [6.4, X])),
  x: g(4, L([0, X], [4, 0]), L([4, X], [0, 0])),
  y: g(4.2, L([4.2, X], [1, D]), L([0, X], atY([4.2, X], [1, D], 0))),
  z: g(3.8, L([0, X], [3.8, X], [0, 0], [3.8, 0])),
  // Capitals.
  A: g(
    5.2,
    L([0, 0], [2.6, C], [5.2, 0]),
    L(atY([0, 0], [2.6, C], -2.4), atY([5.2, 0], [2.6, C], -2.4)),
  ),
  B: g(
    4.4,
    L([0, 0], [0, C], [2.4, C]),
    arc(2.4, -5.25, 1.75, 1.75, -90, 90),
    L([2.4, -3.5], [0, -3.5], [2.6, -3.5]),
    arc(2.6, -1.75, 1.8, 1.75, -90, 90),
    L([2.6, 0], [0, 0]),
  ),
  C: g(5.6, arc(3.2, -3.5, 3.2, 3.5, -40, -320)),
  D: g(5, L([0, 0], [0, C], [1.6, C]), arc(1.6, -3.5, 3.4, 3.5, -90, 90), L([1.6, 0], [0, 0])),
  E: g(4, L([4, C], [0, C], [0, 0], [4, 0]), L([0, -3.5], [3.3, -3.5])),
  F: g(4, L([4, C], [0, C], [0, 0]), L([0, -3.5], [3.3, -3.5])),
  G: g(6.2, arc(3.2, -3.5, 3.2, 3.5, -40, -360), L([6.4, -3.5], [3.8, -3.5])),
  H: g(5, L([0, C], [0, 0]), L([5, C], [5, 0]), L([0, -3.5], [5, -3.5])),
  I: g(0.6, L([0.3, C], [0.3, 0])),
  J: g(3.2, L([3.2, C], [3.2, -1.8]), arc(1.6, -1.8, 1.6, 1.8, 0, 180)),
  K: g(4.6, L([0, C], [0, 0]), L([4.4, C], [0, -2.4]), L(atY([4.4, C], [0, -2.4], -4.1), [4.6, 0])),
  L: g(4, L([0, C], [0, 0], [4, 0])),
  M: g(6, L([0, 0], [0, C], [3, -2], [6, C], [6, 0])),
  N: g(5, L([0, 0], [0, C], [5, 0], [5, C])),
  O: g(7, ellipse(3.5, -3.5, 3.5, 3.5)),
  P: g(
    4.4,
    L([0, 0], [0, C], [2.5, C]),
    arc(2.5, -5.1, 1.9, 1.9, -90, 90),
    L([2.5, -3.2], [0, -3.2]),
  ),
  Q: g(7, ellipse(3.5, -3.5, 3.5, 3.5), L([4.4, -2.2], [7.2, 0.6])),
  R: g(
    4.6,
    L([0, 0], [0, C], [2.5, C]),
    arc(2.5, -5.1, 1.9, 1.9, -90, 90),
    L([2.5, -3.2], [0, -3.2]),
    L([2.2, -3.2], [4.6, 0]),
  ),
  S: g(4.8, arc(2.4, -5.25, 2.2, 1.75, -25, -270), arc(2.4, -1.75, 2.4, 1.75, -90, 155)),
  T: g(5, L([0, C], [5, C]), L([2.5, C], [2.5, 0])),
  U: g(5, L([0, C], [0, -2.5]), arc(2.5, -2.5, 2.5, 2.5, 180, 0), L([5, -2.5], [5, C])),
  V: g(5.4, L([0, C], [2.7, 0], [5.4, C])),
  W: g(7.2, L([0, C], [1.8, 0], [3.6, -5.2], [5.4, 0], [7.2, C])),
  X: g(5, L([0, C], [5, 0]), L([5, C], [0, 0])),
  Y: g(5, L([0, C], [2.5, -3.5], [5, C]), L([2.5, -3.5], [2.5, 0])),
  Z: g(5, L([0, C], [5, C], [0, 0], [5, 0])),
  // Digits.
  '0': g(4.6, ellipse(2.3, -3.5, 2.3, 3.5)),
  '1': g(2, L([0, -5.6], [2, C], [2, 0])),
  '2': g(
    4.6,
    arc(2.3, -4.8, 2.1, 2.2, -165, 25),
    L(pt(at(2.3, -4.8, 2.1, 2.2, 25)), [0, 0], [4.6, 0]),
  ),
  '3': g(4.5, arc(2.2, -5.3, 1.9, 1.7, -160, 90), arc(2.2, -1.8, 2.3, 1.8, -90, 160)),
  '4': g(4.8, L([3.6, 0], [3.6, C], [0, -2.2], [4.8, -2.2])),
  '5': g(
    4.6,
    L([4.2, C], [0.6, C], pt(at(2.3, -2.3, 2.3, 2.3, -140))),
    arc(2.3, -2.3, 2.3, 2.3, -140, 150),
  ),
  '6': g(4.6, ellipse(2.3, -2.3, 2.3, 2.3), arc(4.5, -2.3, 4.5, 4.7, 180, 250)),
  '7': g(4.6, L([0, C], [4.6, C], [1.6, 0])),
  '8': g(4.4, ellipse(2.2, -5.3, 1.8, 1.7), ellipse(2.2, -1.8, 2.2, 1.8)),
  '9': g(4.6, ellipse(2.3, -4.7, 2.3, 2.3), arc(0.1, -4.7, 4.5, 4.7, 0, 90)),
  // Punctuation and symbols.
  '.': g(0.7, dot(0.35, 0)),
  ',': g(0.8, dot(0.35, 0), L([0.7, -0.35], [0.2, 1.3])),
  ':': g(0.7, dot(0.35, 0), dot(0.35, -3.6)),
  ';': g(0.8, dot(0.35, 0), L([0.7, -0.35], [0.2, 1.3]), dot(0.35, -3.6)),
  '!': g(0.7, dot(0.35, 0), L([0.35, C], [0.35, -1.8])),
  '?': g(3.6, arc(1.8, -5.3, 1.8, 1.7, -170, 90), L([1.8, -3.6], [1.8, -1.8]), dot(1.8, 0)),
  "'": g(0.4, L([0.2, C], [0.2, -5.2])),
  '"': g(1.4, L([0.2, C], [0.2, -5.2]), L([1.2, C], [1.2, -5.2])),
  '`': g(1, L([0, -7.4], [1, -6.2])),
  '-': g(2.6, L([0, -2.6], [2.6, -2.6])),
  _: g(4),
  '=': g(3.6, L([0, -3.6], [3.6, -3.6]), L([0, -1.6], [3.6, -1.6])),
  '+': g(4, L([0, -2.6], [4, -2.6]), L([2, -4.6], [2, -0.6])),
  '*': g(
    3,
    L([1.5, -7], [1.5, -4]),
    L(pt(at(1.5, -5.5, 1.5, 1.5, -30)), pt(at(1.5, -5.5, 1.5, 1.5, 150))),
    L(pt(at(1.5, -5.5, 1.5, 1.5, 30)), pt(at(1.5, -5.5, 1.5, 1.5, 210))),
  ),
  '/': g(3.6, L([0, 1.2], [3.6, A])),
  '\\': g(3.6, L([0, A], [3.6, 1.2])),
  '|': g(0.6, L([0.3, A], [0.3, D])),
  '(': g(1.4, arc(2.6, -3, 2.6, 4.8, -122, -238)),
  ')': g(1.4, arc(-1.2, -3, 2.6, 4.8, -58, 58)),
  '[': g(1.6, L([1.6, A], [0, A], [0, 1.5], [1.6, 1.5])),
  ']': g(1.6, L([0, A], [1.6, A], [1.6, 1.5], [0, 1.5])),
  '{': g(1.8, L([1.8, A], [1, -7], [1, -3.8], [0, -3], [1, -2.2], [1, 1], [1.8, 1.5])),
  '}': g(1.8, L([0, A], [0.8, -7], [0.8, -3.8], [1.8, -3], [0.8, -2.2], [0.8, 1], [0, 1.5])),
  '<': g(3.6, L([3.6, -5], [0, -2.6], [3.6, -0.2])),
  '>': g(3.6, L([0, -5], [3.6, -2.6], [0, -0.2])),
  '^': g(3, L([0, -5], [1.5, C], [3, -5])),
  '~': g(4, arc(1, -2.6, 1, 0.8, 180, 360), arc(3, -2.6, 1, 0.8, 180, 0)),
  '#': g(
    4.4,
    L([1.6, -6.6], [1, 0]),
    L([3.6, -6.6], [3, 0]),
    L([0, -4.4], [4.4, -4.4]),
    L([0, -2], [4.2, -2]),
  ),
  $: g(
    4.8,
    arc(2.4, -5.25, 2.2, 1.75, -25, -270),
    arc(2.4, -1.75, 2.4, 1.75, -90, 155),
    L([2.4, -8], [2.4, 1]),
  ),
  '%': g(5, L([0, 0], [5, C]), ellipse(1, -5.8, 1, 1.2), ellipse(4, -1.2, 1, 1.2)),
  '&': g(
    5,
    L([5, 0], pt(at(2.1, -5.6, 1.1, 1.4, 128))),
    arc(2.1, -5.6, 1.1, 1.4, 128, 405),
    bez(pt(at(2.1, -5.6, 1.1, 1.4, 405)), [1.6, -3.4], [0, -2.6], [0.3, -1.2]),
    bez([0.3, -1.2], [0.6, 0.2], [2.6, 0.3], [3.6, -0.8]),
    L([3.6, -0.8], [4.8, -2.6]),
  ),
  '@': g(
    7,
    ellipse(3.6, -3.4, 1.4, 1.6),
    L([5, X], [5, -2.4]),
    bez([5, -2.4], [5, -1.7], [7, -1.6], pt(at(3.6, -3.4, 3.4, 3.6, -5))),
    arc(3.6, -3.4, 3.4, 3.6, -5, -315),
  ),
};

const cache = new Map<string, StrokeGlyph>();

/**
 * The glyph for a character, in units (capitals 7 tall, y down, baseline 0), or undefined if
 * there's none. Its first stroke runs along the baseline from (0, 0) to (advance, 0) through the
 * letter; any further strokes are marks that float.
 */
export function threadGlyph(ch: string): StrokeGlyph | undefined {
  const hit = cache.get(ch);
  if (hit) return hit;
  const def = DEFS[ch];
  if (!def) return undefined;
  const advance = def.w + 2 * SIDE;
  const start = { x: 0, y: 0 };
  const end = { x: advance, y: 0 };
  const lines = [[start, end], ...def.lines.map((l) => l.map((p) => ({ x: p.x + SIDE, y: p.y })))];
  const strokes = routeStrokes(lines, start, end);
  const out = { advance, strokes };
  cache.set(ch, out);
  return out;
}

/**
 * Thread outline: the width of the band each Thread line becomes, in units (capitals 7 tall).
 */
export const THREAD_OUTLINE_WIDTH = 0.42;

const treeCache = new Map<string, StrokeGlyph>();

/**
 * Thread for the outline style: the glyph's lines with every loop opened, so a band `width`
 * units wide along them has one outline (gaps are 1.5 band widths). The baseline from (0, 0) to (advance, 0) is among them and is never
 * opened.
 */
export function threadOutlineGlyph(
  ch: string,
  width = THREAD_OUTLINE_WIDTH,
): StrokeGlyph | undefined {
  const key = `${ch}|${Math.round(width * 1000)}`;
  const hit = treeCache.get(key);
  if (hit) return hit;
  const def = DEFS[ch];
  if (!def) return undefined;
  // Room on each side grows with the band, so neighbouring letters' bands stay apart.
  const side = Math.max(SIDE, width * 0.55 + 0.4);
  const advance = def.w + 2 * side;
  const base = [
    { x: 0, y: 0 },
    { x: advance, y: 0 },
  ];
  const lines = def.lines.map((l) => l.map((p) => ({ x: p.x + side, y: p.y })));
  const out = { advance, strokes: openLoops(lines, [base], width) };
  treeCache.set(key, out);
  return out;
}

/** The characters Thread has. */
export const THREAD_CHARS = Object.keys(DEFS).join('');
