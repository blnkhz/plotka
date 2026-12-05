import { clipPolylinesToShape, offsetShape, ShapeTester } from '../geometry/polygon';
import type { Vec2 } from '../geometry/vec2';
import type { FillRegion, Polyline } from '../model';
import { seededRandom } from '../transforms/random';
import { insetArea } from './patterns';
import { perlin } from './wavy';

/** Which way a motif's open side points (an S-curve: right / left upright, up / down lying). */
export type MotifFacing = 'left' | 'right' | 'up' | 'down';

/** The repeated shape. */
export type MotifShape = 'arc' | 'sCurve' | 'chevron' | 'circle';

/**
 * What an accent is: a full circle, a dot (a circle 40% the size, which a wide nib fills in),
 * the motif at twice the size, a gap (left out), or a mix of all four.
 */
export type AccentKind = 'circle' | 'dot' | 'big' | 'gap' | 'mix';

/** Motif rows settings when a fill doesn't have them yet. */
export const MOTIF_DEFAULTS = {
  motif: 'arc' as MotifShape,
  motifFacing: 'right' as MotifFacing,
  /** Degrees: an arc's sweep (360 = a full circle), a chevron's opening. */
  motifSweep: 180,
  /** % of the row's motif size between neighbouring motifs. */
  motifStep: 40,
  /** How many motif sizes the rows choose from. */
  sizeLevels: 3,
  /** % of the spacing: the smallest motif size. */
  sizeMin: 50,
  /** % of the step: the most a row moves sideways. */
  rowShift: 50,
  /** % chance that a motif is drawn as an accent. */
  accents: 5,
  accentKind: 'circle' as AccentKind,
  /** % : how far noise may pull each row's ends in (0 = rows run to the outline). */
  raggedEdges: 0,
  seed: 1,
  cutMotifs: false,
};

export type MotifOptions = {
  /** mm: the largest motif's size (its diameter). */
  spacing: number;
  inset: number;
  /** Defaults to an arc. */
  motif?: MotifShape;
  facing: MotifFacing;
  sweep: number;
  step: number;
  sizeLevels: number;
  sizeMin: number;
  rowShift: number;
  accents: number;
  /** Defaults to a full circle. */
  accentKind?: AccentKind;
  /** % (0 = off, the default): noise pulls each row's two ends in by up to this share. */
  raggedEdges?: number;
  seed: number;
  cutMotifs: boolean;
};

/** Most motifs per shape, so a tiny spacing can't hang the app. */
const MAX_MOTIFS = 100_000;
/** Max chord error when sampling arcs, mm. */
const ARC_TOLERANCE = 0.02;
/** Longest straight piece checked for fitting inside the shape, mm. */
const FIT_STEP = 0.25;
/** How fast row sizes change from row to row (noise units per row). */
const ROW_NOISE_STEP = 0.37;
/** How fast ragged row ends change from row to row (noise units per row). */
const EDGE_NOISE_STEP = 0.5;
/** Most of a row's width that each end can lose, at 100% ragged edges. */
const EDGE_MAX_SHARE = 0.45;
/** About the 5th–95th percentile of the 1D noise: stretched to [0, 1] for row ends. */
const EDGE_NOISE_SPREAD = 0.6;
/** Accent sizes, as a share of the motif's. */
// A dot's radius: about a nib width for motifs 4–6 nib widths across, so a flat nib fills it in.
const DOT_SHARE = 0.4;
const BIG_SHARE = 2;
const MIX: readonly Exclude<AccentKind, 'mix'>[] = ['circle', 'dot', 'big', 'gap'];

/** The direction (radians, y down) of a motif's middle: away from its open side. */
const BULGE: Record<MotifFacing, number> = {
  right: Math.PI,
  left: 0,
  up: Math.PI / 2,
  down: -Math.PI / 2,
};

/** Arc points around c, radius r, `sweep` radians centered on direction `mid`. */
function arcPoints(c: Vec2, r: number, mid: number, sweep: number, closed: boolean): Vec2[] {
  const da = r > ARC_TOLERANCE ? 2 * Math.acos(1 - ARC_TOLERANCE / r) : Math.PI / 4;
  const n = Math.max(closed ? 12 : 4, Math.ceil(sweep / da));
  const start = mid - sweep / 2;
  const points: Vec2[] = [];
  for (let i = 0; i < (closed ? n : n + 1); i++) {
    const a = start + (sweep * i) / n;
    points.push({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });
  }
  return points;
}

/** Starts an open line at its upper end (the left one when level): a downstroke. */
function downstroke(points: Vec2[]): Vec2[] {
  const a = points[0]!;
  const b = points[points.length - 1]!;
  return b.y < a.y - 1e-9 || (Math.abs(b.y - a.y) <= 1e-9 && b.x < a.x) ? points.reverse() : points;
}

const circle = (c: Vec2, r: number): Polyline => ({
  points: arcPoints(c, r, 0, 2 * Math.PI, true),
  closed: true,
});

/**
 * One motif centered on c, `r` across from its middle to its edge, its bulge (or an S-curve's
 * top half's bulge) pointing along `mid`. Open motifs start at their upper end.
 */
function motif(shape: MotifShape, c: Vec2, r: number, mid: number, sweep: number): Polyline {
  if (shape === 'circle' || (shape === 'arc' && sweep >= 2 * Math.PI - 1e-9)) return circle(c, r);
  if (shape === 'arc')
    return { points: downstroke(arcPoints(c, r, mid, sweep, false)), closed: false };
  if (shape === 'chevron') {
    // The arc's two tips and its middle, joined straight: a chevron inscribed in the arc.
    const at = (a: number) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });
    const half = Math.min(sweep, 2 * Math.PI - 0.01) / 2;
    return { points: downstroke([at(mid - half), at(mid), at(mid + half)]), closed: false };
  }
  // S-curve: two half circles of half the radius, end to end through c, bulging opposite ways:
  // the first toward `mid` (upright and opening right, the top half bulges left, like an S).
  // `along` runs from the first end through c to the other.
  const along = { x: Math.cos(mid - Math.PI / 2), y: Math.sin(mid - Math.PI / 2) };
  const h = r / 2;
  const first = arcPoints({ x: c.x - along.x * h, y: c.y - along.y * h }, h, mid, Math.PI, false);
  const second = arcPoints(
    { x: c.x + along.x * h, y: c.y + along.y * h },
    h,
    mid + Math.PI,
    Math.PI,
    false,
  );
  // The first half runs from c out to its end, the second from c on: turn the first round.
  return { points: downstroke([...first.reverse(), ...second.slice(1)]), closed: false };
}

/** Points along a line no more than FIT_STEP apart, for checking it fits inside the shape. */
function* fitSamples(l: Polyline): Generator<Vec2> {
  const pts = l.closed ? [...l.points, l.points[0]!] : l.points;
  yield pts[0]!;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / FIT_STEP);
    for (let k = 1; k <= n; k++)
      yield { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
  }
}

/**
 * Motif rows: rows of one repeated motif (an arc by default) stacked from the top of the shape
 * down. Each row's motif size comes from smooth noise along the rows, rounded to a few sizes, so
 * sizes come in bands; rows shift sideways at random, and some motifs become accents (a circle,
 * a dot, a big motif or a gap). Only motifs that fit whole are drawn, unless `cutMotifs`. With
 * `raggedEdges`, noise pulls each row's ends in, so even a rectangle gets a stepped outline. Same
 * seed, same rows.
 */
export function motifFill(region: FillRegion, o: MotifOptions): Polyline[] {
  if (!(o.spacing > 0)) return [];
  const area = insetArea(region, o.inset);
  if (!area.length) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const ring of area)
    for (const p of ring) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
  // Grown a hair, so motifs that just touch the outline count as inside.
  const tester = new ShapeTester(offsetShape(area, 1e-3), o.spacing);
  const fits = (l: Polyline) => {
    for (const p of fitSamples(l)) if (!tester.contains(p)) return false;
    return true;
  };
  const seed = Math.round(o.seed);
  const noise = perlin(seed);
  const rnd = seededRandom(seed * 4099 + 11);
  const shape = o.motif ?? 'arc';
  const kind = o.accentKind ?? 'circle';
  const levels = Math.max(1, Math.round(o.sizeLevels));
  const smallest = Math.min(Math.max(o.sizeMin, 1), 100) / 100;
  const sweep = (Math.min(Math.max(o.sweep, 1), 360) * Math.PI) / 180;
  const mid = BULGE[o.facing] ?? BULGE.right;
  const stepShare = Math.max(o.step, 1) / 100;
  const shiftShare = Math.min(Math.max(o.rowShift, 0), 100) / 100;
  const accentChance = Math.min(Math.max(o.accents, 0), 100) / 100;
  const ragged = (Math.min(Math.max(o.raggedEdges ?? 0, 0), 100) / 100) * EDGE_MAX_SHARE;
  /** Noise for one end of row k, stretched to about [0, 1]. */
  const edge = (k: number, side: number) =>
    Math.min(
      Math.max((noise(k * EDGE_NOISE_STEP + 10.5, 2.5 + 2 * side) / EDGE_NOISE_SPREAD + 1) / 2, 0),
      1,
    );

  const motifs: Polyline[] = [];
  let y = minY;
  for (let k = 0; y < maxY && motifs.length < MAX_MOTIFS; k++) {
    // Noise in about [-1, 1] → [0, 1) → one of the levels (the biggest is level levels - 1).
    const t = Math.min(Math.max((noise(k * ROW_NOISE_STEP + 0.5, 0.5) + 1) / 2, 0), 0.999999);
    const level = Math.floor(t * levels);
    const size =
      o.spacing * (levels === 1 ? 1 : smallest + ((1 - smallest) * level) / (levels - 1));
    const r = size / 2;
    const cy = y + r;
    const step = size * stepShare;
    // On a grid from the paper's origin, moved by the row's random shift.
    const shift = rnd() * shiftShare * step;
    const first = Math.floor((minX - r - shift) / step);
    // The row's motifs, before ragged ends trim them. Gaps stay in as undrawn motifs, so a gap
    // at a row's end doesn't move its edge. `inside`: the center is in the shape (cut motifs
    // centered outside only add pieces at the outline and don't count toward the row's width).
    const row: { m: Polyline; cx: number; draw: boolean; inside: boolean }[] = [];
    for (let j = first; ; j++) {
      const cx = j * step + shift;
      if (cx - r > maxX || motifs.length + row.length >= MAX_MOTIFS) break;
      const c = { x: cx, y: cy };
      const accent = accentChance > 0 && rnd() < accentChance;
      // A mix draws its kind only for accents, so other seeds' rows stay as they were.
      const as = accent ? (kind === 'mix' ? MIX[Math.floor(rnd() * MIX.length)]! : kind) : null;
      if (as === 'gap' && ragged === 0) continue;
      const m =
        as === 'circle'
          ? circle(c, r)
          : as === 'dot'
            ? circle(c, r * DOT_SHARE)
            : motif(shape, c, as === 'big' ? r * BIG_SHARE : r, mid, sweep);
      const draw = as !== 'gap';
      if (o.cutMotifs) row.push({ m, cx, draw, inside: ragged === 0 || tester.contains(c) });
      else if (fits(m)) row.push({ m, cx, draw, inside: true });
    }
    // Ragged ends: noise pulls each end in from the outermost motif centered inside. An end
    // that isn't pulled in keeps the cut pieces beyond it.
    let lo = -Infinity;
    let hi = Infinity;
    const inside = ragged > 0 ? row.filter((e) => e.inside) : [];
    if (inside.length) {
      const a = inside[0]!.cx;
      const b = inside[inside.length - 1]!.cx;
      const dl = (b - a) * ragged * edge(k, 0);
      const dr = (b - a) * ragged * edge(k, 1);
      if (dl > 0) lo = a + dl - 1e-9;
      if (dr > 0) hi = b - dr + 1e-9;
    }
    for (const e of row) if (e.draw && e.cx >= lo && e.cx <= hi) motifs.push(e.m);
    y += size;
  }
  return o.cutMotifs ? clipPolylinesToShape(motifs, area, 'inside') : motifs;
}
