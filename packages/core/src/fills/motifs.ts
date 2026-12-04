import { clipPolylinesToShape, offsetShape, ShapeTester } from '../geometry/polygon';
import type { Vec2 } from '../geometry/vec2';
import type { FillRegion, Polyline } from '../model';
import { seededRandom } from '../transforms/random';
import { insetArea } from './patterns';
import { perlin } from './wavy';

/** Which way an arc's open side points. */
export type MotifFacing = 'left' | 'right' | 'up' | 'down';

/** Motif rows settings when a fill doesn't have them yet. */
export const MOTIF_DEFAULTS = {
  motifFacing: 'right' as MotifFacing,
  /** Degrees of arc; 360 = full circles. */
  motifSweep: 180,
  /** % of the row's motif size between neighbouring motifs. */
  motifStep: 40,
  /** How many motif sizes the rows choose from. */
  sizeLevels: 3,
  /** % of the spacing: the smallest motif size. */
  sizeMin: 50,
  /** % of the step: the most a row moves sideways. */
  rowShift: 50,
  /** % chance that a motif is drawn as a full circle. */
  accents: 5,
  seed: 1,
  cutMotifs: false,
};

export type MotifOptions = {
  /** mm: the largest motif's size (its diameter). */
  spacing: number;
  inset: number;
  facing: MotifFacing;
  sweep: number;
  step: number;
  sizeLevels: number;
  sizeMin: number;
  rowShift: number;
  accents: number;
  seed: number;
  cutMotifs: boolean;
};

/** Most motifs per shape, so a tiny spacing can't hang the app. */
const MAX_MOTIFS = 100_000;
/** Max chord error when sampling arcs, mm. */
const ARC_TOLERANCE = 0.02;
/** How fast row sizes change from row to row (noise units per row). */
const ROW_NOISE_STEP = 0.37;

/** The direction (radians, y down) of an arc's middle: away from its open side. */
const BULGE: Record<MotifFacing, number> = {
  right: Math.PI,
  left: 0,
  up: Math.PI / 2,
  down: -Math.PI / 2,
};

/**
 * Arc points around c, radius r, `sweep` radians centered on direction `mid`, from its upper
 * tip.
 */
function arc(c: Vec2, r: number, mid: number, sweep: number): Polyline {
  const full = sweep >= 2 * Math.PI - 1e-9;
  const da = r > ARC_TOLERANCE ? 2 * Math.acos(1 - ARC_TOLERANCE / r) : Math.PI / 4;
  const n = Math.max(full ? 12 : 4, Math.ceil(sweep / da));
  const start = mid - sweep / 2;
  const points: Vec2[] = [];
  const count = full ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const a = start + (sweep * i) / n;
    points.push({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });
  }
  // Start at the upper tip (the left one when level), so every arc is a downstroke.
  const a = points[0]!;
  const b = points[points.length - 1]!;
  if (!full && (b.y < a.y - 1e-9 || (Math.abs(b.y - a.y) <= 1e-9 && b.x < a.x))) points.reverse();
  return { points, closed: full };
}

/**
 * Motif rows: rows of one repeated arc stacked from the top of the shape down. Each row's motif
 * size comes from smooth noise along the rows, rounded to a few sizes, so sizes come in bands;
 * rows shift sideways at random, and some motifs become full circles (accents). Only motifs
 * that fit whole are drawn, unless `cutMotifs`. Same seed, same rows.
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
  const seed = Math.round(o.seed);
  const noise = perlin(seed);
  const rnd = seededRandom(seed * 4099 + 11);
  const levels = Math.max(1, Math.round(o.sizeLevels));
  const smallest = Math.min(Math.max(o.sizeMin, 1), 100) / 100;
  const sweep = (Math.min(Math.max(o.sweep, 1), 360) * Math.PI) / 180;
  const mid = BULGE[o.facing] ?? BULGE.right;
  const stepShare = Math.max(o.step, 1) / 100;
  const shiftShare = Math.min(Math.max(o.rowShift, 0), 100) / 100;
  const accentChance = Math.min(Math.max(o.accents, 0), 100) / 100;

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
    for (let j = first; ; j++) {
      const cx = j * step + shift;
      if (cx - r > maxX || motifs.length >= MAX_MOTIFS) break;
      const accent = accentChance > 0 && rnd() < accentChance;
      const m = arc({ x: cx, y: cy }, r, mid, accent ? 2 * Math.PI : sweep);
      if (o.cutMotifs) motifs.push(m);
      else if (m.points.every((p) => tester.contains(p))) motifs.push(m);
    }
    y += size;
  }
  return o.cutMotifs ? clipPolylinesToShape(motifs, area, 'inside') : motifs;
}
