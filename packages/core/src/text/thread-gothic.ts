import type { Vec2 } from '../geometry/vec2';
import { nibSweep, strokeOutline, unionShapes, type Shape } from '../geometry/polygon';

/**
 * Thread gothic: a textura in the spirit of Thread outline. Every letter stands on one hairline
 * thread along the baseline, so the letters of a line are all joined. Under a letter the thread
 * stops where the letter first meets the baseline and starts again where it last does, so a
 * counter that opens downwards (n, m, h) stays open; counters closed in the letter itself (o, a,
 * e) keep their own outline inside, as blackletter's do. The letters are drawn as
 * skeletons and swept with a broad nib held at `NIB_ANGLE`, which gives the thick stems, diamond
 * heads and feet and thin joins of blackletter; ornaments (the inner lines of the capitals,
 * curls, spurs) and the thread itself are drawn with a fine round pen instead.
 *
 * Units, y down: baseline 0, x-height −5, capitals −7, ascenders −7.5, descenders +2.5.
 */

export const GOTHIC_CAP = 7;
/** Degrees above horizontal the nib is held at. */
export const GOTHIC_NIB_ANGLE = 40;
/** The usual nib width, in units (capitals 7 tall): 14 % of the capital height. */
export const GOTHIC_NIB_WIDTH = 0.98;

const X = -5;
const C = -7;
const A = -7.5;
const DE = 2.5;
/** Size of the diamond heads and feet. */
const D = 0.45;

type Line = Vec2[];
const L = (...pts: [number, number][]): Line => pts.map(([x, y]) => ({ x, y }));

/** A stem at x from `top` to `bot`, with a diamond head and foot. */
const stem = (x: number, top: number, bot = 0): Line =>
  L([x - D, top], [x, top + D], [x, bot - D], [x + D, bot]);
/** A diamond dot (the nib's square), its middle at (x, y). */
const dia = (x: number, y: number): Line => L([x - 0.25, y - 0.25], [x + 0.25, y + 0.25]);
/** From a stem at x1 up over the top to a stem at x2 coming down to the baseline (n, m, h). */
const shoulder = (x1: number, x2: number, top = X, bot = 0): Line =>
  L([x1, top + 1], [x1 + 0.9, top], [x2 - D, top], [x2, top + D], [x2, bot - D], [x2 + D, bot]);
/** The textura bowl: a hexagon with its top-left and bottom-right corners cut long. */
const bowl = (x0: number, x1: number, top = X, bot = 0): Line =>
  L(
    [x0, top + 0.9],
    [x0 + 0.9, top],
    [x1 - D, top],
    [x1, top + D],
    [x1, bot - 0.9],
    [x1 - 0.9, bot],
    [x0 + D, bot],
    [x0, bot - D],
    [x0, top + 0.9],
  );
/** The round-cornered "C" of the capitals, open at the right. */
const capC = (w: number): Line =>
  L(
    [w, C + 1],
    [w, C + D],
    [w - D, C],
    [1.2, C],
    [0, C + 1.2],
    [0, -1.2],
    [1.2, 0],
    [w - 0.8, 0],
    [w + 0.1, -0.9],
  );

/** Lines swept by the nib, and ornaments drawn with the fine pen. */
type Def = { w: number; nib: Line[]; hair: Line[] };
const g = (w: number, nib: Line[] = [], hair: Line[] = []): Def => ({ w, nib, hair });

const DEFS: Record<string, Def> = {
  ' ': g(2),
  // Lowercase.
  a: g(3.05, [
    L([0.6, X + 0.6], [1.2, X], [2.15, X], [2.6, X + D], [2.6, -D], [3.05, 0]),
    L([2.6, -3.0], [0.45, -3.0], [0, -2.55], [0, -D], [0.45, 0], [1.6, 0], [2.6, -0.9]),
  ]),
  b: g(3.05, [
    stem(0.45, A),
    L([0.45, X + 1], [1.35, X], [2.6, X], [3.05, X + D], [3.05, -0.9], [2.15, 0], [0.9, 0]),
  ]),
  c: g(2.9, [
    L(
      [2.9, X + 0.9],
      [2.9, X + D],
      [2.45, X],
      [0.9, X],
      [0, X + 0.9],
      [0, -D],
      [0.45, 0],
      [2.0, 0],
      [2.9, -0.9],
    ),
  ]),
  d: g(3.5, [
    stem(3.05, A),
    L([3.05, X], [0.9, X], [0, X + 0.9], [0, -D], [0.45, 0], [2.0, 0], [3.05, -1]),
  ]),
  e: g(2.85, [
    L(
      [0, -2.6],
      [2.85, -3.6],
      [2.85, X + D],
      [2.4, X],
      [0.9, X],
      [0, X + 0.9],
      [0, -D],
      [0.45, 0],
      [2.0, 0],
      [2.85, -0.9],
    ),
  ]),
  f: g(3.05, [
    L([0.9, 0], [0.45, -D], [0.45, A + 0.9], [1.35, A], [2.6, A], [3.05, A + D]),
    L([0, X], [2.4, X]),
  ]),
  g: g(3.05, [
    L([2.6, X], [0.9, X], [0, X + 0.9], [0, -1.2], [0.45, -0.75], [3.05, -0.75]),
    L([2.6, X], [3.05, X + D], [3.05, 1.6], [2.15, DE], [0.45, DE], [0, DE - D]),
  ]),
  h: g(3.5, [stem(0.45, A), shoulder(0.45, 3.05)]),
  i: g(0.9, [stem(0.45, X), dia(0.45, -6.2)]),
  j: g(1.35, [L([0.45, X], [0.9, X + D], [0.9, 1.4], [0, DE]), dia(0.9, -6.2)]),
  k: g(3.05, [
    stem(0.45, A),
    L([2.6, X], [2.6, -3.9], [1.6, -2.8], [0.45, -2.8]),
    L([1.6, -2.8], [2.6, -1.6], [2.6, -D], [3.05, 0]),
  ]),
  l: g(0.9, [stem(0.45, A)]),
  m: g(5.3, [stem(0.45, X), shoulder(0.45, 2.65), shoulder(2.65, 4.85)]),
  n: g(3.5, [stem(0.45, X), shoulder(0.45, 3.05)]),
  o: g(2.85, [bowl(0, 2.85)]),
  p: g(3.05, [
    L([0, X], [0.45, X + D], [0.45, DE]),
    L([0.45, X + 1], [1.35, X], [2.6, X], [3.05, X + D], [3.05, -1], [2.15, 0], [0.45, 0]),
  ]),
  q: g(3.05, [
    L([3.05, X], [0.9, X], [0, X + 0.9], [0, -D], [0.45, 0], [3.05, 0]),
    L([2.6, X], [3.05, X + D], [3.05, DE]),
  ]),
  r: g(2.65, [
    stem(0.45, X),
    L([0.45, X + 1], [1.35, X], [2.2, X], [2.65, X + D], [2.65, X + 0.9]),
  ]),
  s: g(2.7, [
    L(
      [2.7, X + 0.9],
      [2.7, X + D],
      [2.25, X],
      [0.9, X],
      [0.2, X + 0.7],
      [0.2, -3.2],
      [2.7, -2.0],
      [2.7, -0.7],
      [2.0, 0],
      [0.45, 0],
      [0, -D],
      [0, -0.9],
    ),
  ]),
  t: g(2.4, [
    L([0, -6.0], [0.45, -6.4], [0.45, -D], [0.9, 0], [2.0, 0], [2.4, -0.4]),
    L([0, X], [2.4, X]),
  ]),
  u: g(3.5, [
    L([0, X], [0.45, X + D], [0.45, -1], [1.35, 0], [2.6, 0]),
    L([2.6, X], [3.05, X + D], [3.05, -D], [3.5, 0]),
  ]),
  v: g(2.6, [
    L([0, X], [0.45, X + D], [0.45, -1.2], [1.6, 0], [2.6, -1.0], [2.6, X + D], [2.15, X]),
  ]),
  w: g(4.2, [
    L([0, X], [0.45, X + D], [0.45, -1.2], [1.4, 0], [2.3, -1.0], [2.3, X + 0.6]),
    L([2.3, -1.0], [3.3, 0], [4.2, -1.0], [4.2, X + D], [3.75, X]),
  ]),
  x: g(3.05, [L([0, X], [0.45, X + D], [2.6, -D], [3.05, 0]), L([3.05, X], [0, 0])]),
  y: g(2.6, [
    L([0, X], [0.45, X + D], [0.45, -1.2], [1.4, 0], [2.6, 0]),
    L([2.15, X], [2.6, X + D], [2.6, 1.4], [1.7, DE], [0.2, DE]),
  ]),
  z: g(2.9, [L([0, X + 0.9], [0.9, X], [2.9, X], [0, 0], [2.0, 0], [2.9, -0.9])]),
  // Capitals: the nib draws the letter, the fine pen its ornaments.
  A: g(
    3.85,
    [
      L([0, -D], [0.45, 0]),
      L([0.45, 0], [0.45, -4.4], [1.9, C], [3.4, C + 1.4], [3.4, -D], [3.85, 0]),
      L([0.45, -3.0], [3.4, -3.0]),
    ],
    [L([1.9, -1.0], [1.9, -2.2]), L([1.9, -3.8], [1.9, -5.2])],
  ),
  B: g(
    4.1,
    [
      L(
        [0, C],
        [0.45, C + D],
        [0.45, -D],
        [0.9, 0],
        [3.2, 0],
        [4.1, -0.9],
        [4.1, -2.6],
        [3.4, -3.4],
        [0.45, -3.4],
      ),
      L([0.45, C + 1], [1.35, C], [3.0, C], [3.7, C + 0.7], [3.7, -4.4], [3.0, -3.4]),
    ],
    [L([1.5, -6.2], [1.5, -0.8])],
  ),
  C: g(4.2, [capC(4.1)], [L([1.3, -5.8], [1.3, -1.2]), L([4.1, C + 1], [4.7, C + 1.6])]),
  D: g(
    4.4,
    [
      L(
        [0, C],
        [0.45, C + D],
        [0.45, -D],
        [0.9, 0],
        [3.2, 0],
        [4.4, -1.2],
        [4.4, C + 1.2],
        [3.2, C],
        [1.35, C],
        [0.45, C + 1],
      ),
    ],
    [L([1.6, -6.0], [1.6, -1.0])],
  ),
  E: g(
    4.2,
    [capC(4.1), L([0, -3.5], [3.0, -3.5], [3.0, -4.3])],
    [L([1.3, -5.6], [1.3, -4.2]), L([1.3, -2.8], [1.3, -1.4])],
  ),
  F: g(
    4.4,
    [
      stem(0.45, C),
      L([0.45, C + 0.8], [1.25, C], [4.0, C], [4.4, C + 0.6]),
      L([0.45, -3.6], [3.0, -3.6]),
    ],
    [L([1.6, -6.2], [1.6, -4.2]), L([4.4, C + 0.6], [4.4, C + 1.4], [3.8, C + 1.8])],
  ),
  G: g(
    4.3,
    [
      L(
        [4.1, C + 1],
        [4.1, C + D],
        [3.65, C],
        [1.2, C],
        [0, C + 1.2],
        [0, -1.2],
        [1.2, 0],
        [3.4, 0],
        [4.3, -0.9],
        [4.3, -3.2],
        [2.4, -3.2],
      ),
    ],
    [L([1.3, -5.6], [1.3, -1.4])],
  ),
  H: g(
    4.35,
    [stem(0.45, C), L([0.45, -3.8], [1.4, -4.6], [3.2, -4.6], [3.9, -3.9], [3.9, -D], [4.35, 0])],
    [L([1.6, -6.4], [1.6, -5.0]), L([2.1, -3.6], [2.1, -1.2])],
  ),
  I: g(
    1.5,
    [L([0.6, C], [1.05, C + D], [1.05, -D], [1.5, 0])],
    [L([1.05, C + 1.2], [0.2, C + 2.0], [0.2, C + 3.0])],
  ),
  J: g(
    1.5,
    [L([0.6, C], [1.05, C + D], [1.05, 1.2], [0, DE])],
    [L([1.05, C + 1.2], [0.2, C + 2.0], [0.2, C + 3.0])],
  ),
  K: g(
    4.25,
    [
      stem(0.45, C),
      L([3.8, C], [3.8, -4.6], [2.6, -3.6], [0.45, -3.6]),
      L([2.6, -3.6], [3.8, -2.2], [3.8, -D], [4.25, 0]),
    ],
    [L([1.6, -6.4], [1.6, -4.4])],
  ),
  L: g(
    4.1,
    [L([0, C], [0.45, C + D], [0.45, -D], [0.9, 0], [3.6, 0], [4.1, -0.6])],
    [L([1.6, -6.2], [1.6, -1.0])],
  ),
  M: g(
    5.3,
    [stem(0.45, C), shoulder(0.45, 2.65, C), shoulder(2.65, 4.85, C)],
    [L([1.55, -5.8], [1.55, -1]), L([3.75, -5.8], [3.75, -1])],
  ),
  N: g(3.5, [stem(0.45, C), shoulder(0.45, 3.05, C)], [L([1.75, -5.8], [1.75, -1])]),
  O: g(4.4, [bowl(0, 4.4, C)], [L([1.4, -5.6], [1.4, -1.4]), L([3.0, -5.6], [3.0, -1.4])]),
  P: g(
    4.0,
    [
      stem(0.45, C),
      L([0.45, C + 1], [1.35, C], [3.3, C], [4.0, C + 0.7], [4.0, -3.6], [3.3, -2.9], [0.45, -2.9]),
    ],
    [L([1.6, -6.0], [1.6, -3.6])],
  ),
  Q: g(
    4.6,
    [bowl(0, 4.4, C), L([2.4, -1.4], [4.6, 1.3])],
    [L([1.4, -5.6], [1.4, -1.4]), L([3.0, -5.6], [3.0, -2.4])],
  ),
  R: g(
    4.05,
    [
      stem(0.45, C),
      L([0.45, C + 1], [1.35, C], [3.3, C], [4.0, C + 0.7], [4.0, -3.6], [3.3, -2.9], [0.45, -2.9]),
      L([2.0, -2.9], [3.6, -1.2], [3.6, -D], [4.05, 0]),
    ],
    [L([1.6, -6.0], [1.6, -3.6])],
  ),
  S: g(
    4.0,
    [
      L(
        [4.0, C + 1],
        [4.0, C + D],
        [3.55, C],
        [1.2, C],
        [0.3, C + 0.9],
        [0.3, -4.6],
        [4.0, -2.6],
        [4.0, -1.0],
        [3.0, 0],
        [0.9, 0],
        [0, -0.9],
      ),
    ],
    [L([2.2, -5.4], [2.2, -4.0]), L([0.3, -4.6], [-0.4, -4.0])],
  ),
  T: g(
    5.0,
    [L([0, C + 0.9], [0.9, C], [4.6, C], [5.0, C + 0.5]), L([2.5, C], [2.5, -D], [2.95, 0])],
    [L([1.5, -5.8], [1.5, -3.0]), L([5.0, C + 0.5], [5.0, C + 1.4], [4.4, C + 1.9])],
  ),
  U: g(
    4.3,
    [
      L([0, C], [0.45, C + D], [0.45, -1.2], [1.6, 0], [3.4, 0]),
      L([3.4, C], [3.85, C + D], [3.85, -D], [4.3, 0]),
    ],
    [L([1.9, -6.0], [1.9, -1.4])],
  ),
  V: g(
    3.6,
    [L([0, C], [0.45, C + D], [0.45, -1.6], [2.0, 0], [3.6, -1.6], [3.6, C + D], [3.15, C])],
    [L([2.0, -6.0], [2.0, -1.6])],
  ),
  W: g(
    5.2,
    [
      L([0, C], [0.45, C + D], [0.45, -1.6], [1.6, 0], [2.8, -1.4], [2.8, C + 1.2]),
      L([2.8, -1.4], [4.0, 0], [5.2, -1.6], [5.2, C + D], [4.75, C]),
    ],
    [L([1.6, -6], [1.6, -1.6]), L([4.0, -6], [4.0, -1.6])],
  ),
  X: g(
    4.05,
    [L([0, C], [0.45, C + D], [3.6, -D], [4.05, 0]), L([4.05, C], [0, 0])],
    [L([2.0, -6.4], [2.0, -4.8])],
  ),
  Y: g(
    3.6,
    [
      L([0, C], [0.45, C + D], [0.45, -1.6], [2.0, 0], [3.6, 0]),
      L([3.15, C], [3.6, C + D], [3.6, 1.2], [2.6, DE], [0.6, DE]),
    ],
    [L([2.0, -6.0], [2.0, -1.6])],
  ),
  Z: g(
    4.2,
    [L([0, C + 1], [1.0, C], [4.2, C], [0, 0], [3.2, 0], [4.2, -1.0])],
    [L([0.8, -3.5], [3.4, -3.5])],
  ),
  // Digits.
  '0': g(3.4, [
    L([0, C + 1], [1, C], [2.4, C], [3.4, C + 1], [3.4, -1], [2.4, 0], [1, 0], [0, -1], [0, C + 1]),
  ]),
  '1': g(1.65, [L([0, C + 1.4], [1.2, C], [1.2, -D], [1.65, 0])]),
  '2': g(3.4, [
    L([0, C + 1], [1, C], [2.4, C], [3.4, C + 1], [3.4, -3.6], [0, -0.4], [0, 0], [3.4, 0]),
  ]),
  '3': g(3.4, [
    L([0, C + 1], [1, C], [2.4, C], [3.4, C + 1], [3.4, -4.6], [2.4, -3.6], [1.2, -3.6]),
    L([2.4, -3.6], [3.4, -2.6], [3.4, -1], [2.4, 0], [1, 0], [0, -1]),
  ]),
  '4': g(3.6, [stem(2.6, C), L([2.6, C], [0, -2.4], [3.6, -2.4])]),
  '5': g(3.4, [
    L(
      [3.4, C],
      [0.4, C],
      [0.4, -3.8],
      [2.4, -3.8],
      [3.4, -2.8],
      [3.4, -1],
      [2.4, 0],
      [1, 0],
      [0, -1],
    ),
  ]),
  '6': g(3.4, [
    L(
      [3.2, C + 0.6],
      [2.6, C],
      [1, C],
      [0, C + 1],
      [0, -1],
      [1, 0],
      [2.4, 0],
      [3.4, -1],
      [3.4, -2.8],
      [2.4, -3.8],
      [0, -3.8],
    ),
  ]),
  '7': g(3.4, [L([0, C + 0.6], [0.6, C], [3.4, C], [1.2, 0])]),
  '8': g(3.4, [
    L(
      [1, -3.8],
      [0, -4.8],
      [0, C + 1],
      [1, C],
      [2.4, C],
      [3.4, C + 1],
      [3.4, -4.8],
      [2.4, -3.8],
      [1, -3.8],
      [0, -2.8],
      [0, -1],
      [1, 0],
      [2.4, 0],
      [3.4, -1],
      [3.4, -2.8],
      [2.4, -3.8],
    ),
  ]),
  '9': g(3.4, [
    L(
      [3.4, -3.2],
      [1, -3.2],
      [0, -4.2],
      [0, C + 1],
      [1, C],
      [2.4, C],
      [3.4, C + 1],
      [3.4, -1],
      [2.4, 0],
      [0.2, 0],
    ),
  ]),
  // Punctuation.
  '.': g(0.6, [dia(0.3, -0.55)]),
  ',': g(0.8, [L([0.05, -0.8], [0.55, -0.3], [0.1, 1.2])]),
  ':': g(0.6, [dia(0.3, -0.55), dia(0.3, -3.6)]),
  ';': g(0.8, [L([0.05, -0.8], [0.55, -0.3], [0.1, 1.2]), dia(0.3, -3.6)]),
  '!': g(0.9, [L([0.45, C], [0.45, -2.4]), dia(0.45, -0.55)]),
  '?': g(3.4, [
    L([0, C + 1], [1, C], [2.4, C], [3.4, C + 1], [3.4, -4.4], [1.7, -3.0], [1.7, -2.0]),
    dia(1.7, -0.55),
  ]),
  "'": g(0.6, [L([0.3, C], [0.3, -5.4])]),
  '"': g(1.6, [L([0.3, C], [0.3, -5.4]), L([1.3, C], [1.3, -5.4])]),
  '-': g(2.4, [L([0, -2.6], [2.4, -2.6])]),
  '(': g(1.2, [L([1.2, A], [0.2, -6], [0.2, 0.5], [1.2, 1.5])]),
  ')': g(1.2, [L([0, A], [1, -6], [1, 0.5], [0, 1.5])]),
  '+': g(3.0, [L([1.5, -4.4], [1.5, -1.4]), L([0, -2.9], [3.0, -2.9])]),
  '=': g(3.0, [L([0, -3.7], [3.0, -3.7]), L([0, -2.1], [3.0, -2.1])]),
  '*': g(2.6, [L([1.3, C], [1.3, -4.4]), L([0, -6.3], [2.6, -5.1]), L([0, -5.1], [2.6, -6.3])]),
  '%': g(4.2, [L([0, 0], [4.2, C]), bowl(0, 1.4, C, -4.4), bowl(2.8, 4.2, -2.6, 0)]),
  '&': g(4.0, [
    L(
      [4.0, 0],
      [3.2, 0],
      [0.9, -4.2],
      [0.9, C + 0.9],
      [1.8, C],
      [2.7, C],
      [3.2, C + 0.5],
      [3.2, -5.0],
      [0, -2.4],
      [0, -0.9],
      [0.9, 0],
      [2.2, 0],
      [3.6, -2.0],
      [3.6, -2.8],
    ),
  ]),
  '/': g(3.2, [L([0, 1.2], [3.2, A])]),
};

/** Space on each side of a letter, along the thread, for a nib this wide. */
const sideFor = (nib: number) => 0.35 + nib * 0.3;
/** How thick the fine pen and the nib's own edge are, for a nib this wide. */
export const gothicHairline = (nib: number) => Math.max(0.12, nib * 0.14);

/**
 * A glyph of Thread gothic: lines for the nib, lines for the fine pen, and the stretch of the
 * baseline (x0 to x1) the thread leaves out under it, where the letter stands on the baseline.
 */
export type GothicGlyph = {
  advance: number;
  /** Every line, nib's and fine pen's. */
  strokes: Vec2[][];
  nib: Vec2[][];
  hair: Vec2[][];
  bare?: [number, number];
};

const cache = new Map<string, GothicGlyph>();

/**
 * The glyph for a character at a nib this wide (units), or undefined if there's none. The thread
 * along the baseline isn't among its lines: the layout draws it along the row, leaving out each
 * glyph's `bare` stretch, so counters that open downwards (n, m, h) stay open.
 */
export function gothicGlyph(ch: string, nib = GOTHIC_NIB_WIDTH): GothicGlyph | undefined {
  const key = `${ch}|${Math.round(nib * 1000)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const def = DEFS[ch];
  if (!def) return undefined;
  const side = sideFor(nib);
  const minX = Math.min(0, ...[...def.nib, ...def.hair].flat().map((p) => p.x));
  const dx = side - minX;
  const advance = def.w - minX + 2 * side;
  const move = (l: Line) => l.map((p) => ({ x: p.x + dx, y: p.y }));
  const nibLines = def.nib.map(move);
  const hairLines = def.hair.map(move);
  const out: GothicGlyph = {
    advance,
    strokes: [...nibLines, ...hairLines],
    nib: nibLines,
    hair: hairLines,
  };
  // Where the letter's own lines touch or cross the baseline.
  const xs: number[] = [];
  for (const l of [...out.nib, ...out.hair])
    for (let i = 0; i < l.length; i++) {
      const p = l[i]!;
      if (Math.abs(p.y) < 1e-9) xs.push(p.x);
      const q = l[i + 1];
      if (q && p.y * q.y < 0) xs.push(p.x + ((q.x - p.x) * p.y) / (p.y - q.y));
    }
  if (xs.length > 1) {
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    if (x1 - x0 > 1e-6) out.bare = [x0, x1];
  }
  cache.set(key, out);
  return out;
}

/** The outline of nib lines and fine-pen lines (the thread among them), as rings. */
export function gothicShape(nibLines: Vec2[][], hairLines: Vec2[][], nib: number): Shape {
  const hair = gothicHairline(nib);
  return unionShapes(
    nibSweep(nibLines, nib, GOTHIC_NIB_ANGLE, hair),
    strokeOutline(hairLines, hair, Math.min(0.01, hair * 0.05)),
  );
}

/** The characters Thread gothic has. */
export const GOTHIC_CHARS = Object.keys(DEFS).join('');
