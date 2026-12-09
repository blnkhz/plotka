import type { Vec2 } from '../geometry/vec2';
import type { Polyline } from '../model';
import {
  clipPolylinesToShape,
  intersectShapes,
  normalizeShape,
  shapeArea,
  shapeCentroid,
  ShapeTester,
  type Shape,
} from '../geometry/polygon';
import { primitiveStroke } from '../doodle/primitives';
import { mergeTouching } from '../optimize/merge';
import { seededRandom } from '../transforms/random';

/**
 * Mazes (labyrinths): a grid of cells laid over a shape, cut to it, and joined into a perfect
 * maze (exactly one way between any two cells) by a random spanning tree. Walls are the edges
 * the tree doesn't pass through; the shape's outline is the outer wall, with an entrance and an
 * exit cut into it. The way from one to the other is the solution.
 */

/** The outline the maze fills: a basic shape in a box, or closed shapes taken from a layer. */
export const MAZE_SHAPES = [
  'rectangle',
  'ellipse',
  'triangle',
  'hexagon',
  'star',
  'custom',
] as const;
export type MazeShape = (typeof MAZE_SHAPES)[number];

/** Cell grids: squares, hexagons, triangles, or rings split into sectors (circular). */
export const MAZE_GRIDS = ['square', 'hex', 'triangle', 'polar'] as const;
export type MazeGrid = (typeof MAZE_GRIDS)[number];

/** How the tree grows: long winding corridors, or many short branches. */
export const MAZE_STYLES = ['winding', 'branching'] as const;
export type MazeStyle = (typeof MAZE_STYLES)[number];

export type MazeSettings = {
  shape: MazeShape;
  grid: MazeGrid;
  /** Width of a corridor, mm (the distance between neighboring cells' centers). */
  cell: number;
  style: MazeStyle;
  seed: number;
  /** Where the way in is: cut into the outer wall, or in the middle of the maze. */
  start: 'edge' | 'center';
  /** Also make the way from the entrance to the exit (its own layer). */
  solution: boolean;
  /** Draw the shape's outline as the outer wall. */
  outline: boolean;
};

export const defaultMazeSettings = (): MazeSettings => ({
  shape: 'rectangle',
  grid: 'square',
  cell: 8,
  style: 'winding',
  seed: 1,
  start: 'edge',
  solution: false,
  outline: true,
});

export type MazeResult = {
  walls: Polyline[];
  /** One line per separate part of the maze that has a way through. */
  solution: Polyline[];
  /** Cells in the maze. */
  cells: number;
  /** The corridor width used: bigger than asked for when that many cells would be too many. */
  cell: number;
  capped: boolean;
};

/** Most cells in one maze: beyond this the cells are made bigger. */
export const MAZE_MAX_CELLS = 40_000;
/** A cell cut by the outline takes part if at least this share of it is inside. */
const KEEP_FRACTION = 0.35;
/** Two cells are joined only through an edge with at least this share inside the shape. */
const PASSAGE_FRACTION = 0.5;

type Edge = { a: number; b: number; path: Vec2[] };
type Grid = { cells: Vec2[][]; edges: Edge[] };

// --- shapes ---

/** The outline of a basic maze shape filling a box at the origin. */
export function mazeShapeOutline(
  shape: Exclude<MazeShape, 'custom'>,
  size: { width: number; height: number },
): Shape {
  const stroke = primitiveStroke(shape, { x: 0, y: 0 }, { x: size.width, y: size.height });
  return normalizeShape([stroke.points]);
}

const ringBounds = (rings: Vec2[][]) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rings)
    for (const p of r) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  return { minX, minY, maxX, maxY };
};
type Box = ReturnType<typeof ringBounds>;

const polygonArea = (r: Vec2[]) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += r[j]!.x * r[i]!.y - r[i]!.x * r[j]!.y;
  return Math.abs(a) / 2;
};

const pathLength = (p: Vec2[]) => {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y);
  return l;
};

/** The point halfway along a line. */
/** Signed area: positive for outer rings, negative for holes (as Clipper gives them). */
const signedArea = (r: Vec2[]) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += r[j]!.x * r[i]!.y - r[i]!.x * r[j]!.y;
  return a / 2;
};

/**
 * A shape's separate pieces, each an outer ring with its holes. Rings that pass through the same
 * point twice (two pieces touching at a point) are split there first, so touching pieces are
 * separate too.
 */
function separatePieces(shape: Shape): Shape[] {
  const loops: Vec2[][] = [];
  const split = (ring: Vec2[]) => {
    const seen = new Map<string, number>();
    for (let i = 0; i < ring.length; i++) {
      const key = `${ring[i]!.x},${ring[i]!.y}`;
      const j = seen.get(key);
      if (j !== undefined) {
        split(ring.slice(j, i));
        split([...ring.slice(0, j), ...ring.slice(i)]);
        return;
      }
      seen.set(key, i);
    }
    if (ring.length >= 3 && Math.abs(signedArea(ring)) > 1e-12) loops.push(ring);
  };
  for (const r of shape) split(r);
  const outers = loops.filter((r) => signedArea(r) > 0);
  const parts: Shape[] = outers.map((r) => [r]);
  for (const hole of loops.filter((r) => signedArea(r) < 0)) {
    // Its owner: the smallest outer ring around a point of it that isn't on a pinch.
    const a = hole[0]!;
    const b = hole[1]!;
    const probe = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    let best = -1;
    outers.forEach((r, i) => {
      if (!new ShapeTester([r]).contains(probe)) return;
      if (best < 0 || signedArea(r) < signedArea(outers[best]!)) best = i;
    });
    if (best >= 0) parts[best]!.push(hole);
  }
  return parts;
}

/** How far a point is from the nearest of some rings' edges. */
function ringsDistance(p: Vec2, rings: Vec2[][]): number {
  let best = Infinity;
  for (const r of rings)
    for (let i = 0; i < r.length; i++) {
      const a = r[i]!;
      const b = r[(i + 1) % r.length]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(
        0,
        Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
      );
      best = Math.min(best, Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y));
    }
  return best;
}

function midpoint(p: Vec2[]): Vec2 {
  const half = pathLength(p) / 2;
  let run = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (run + d >= half && d > 0) {
      const t = (half - run) / d;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    run += d;
  }
  return p[p.length - 1]!;
}

/**
 * The outline's segments, bucketed on a grid, to find quickly whether a cell or edge is near the
 * outline and where the outline's nearest point is.
 */
class OutlineIndex {
  private readonly buckets = new Map<string, number[]>();
  /** Segment i: ring, index of its first point, and its ends. */
  readonly segs: { ring: number; i: number; a: Vec2; b: Vec2 }[] = [];

  constructor(
    readonly rings: Vec2[][],
    private readonly size: number,
  ) {
    rings.forEach((r, ri) => {
      for (let i = 0; i < r.length; i++) {
        const a = r[i]!;
        const b = r[(i + 1) % r.length]!;
        const s = this.segs.length;
        this.segs.push({ ring: ri, i, a, b });
        this.each(
          Math.min(a.x, b.x),
          Math.min(a.y, b.y),
          Math.max(a.x, b.x),
          Math.max(a.y, b.y),
          (k) => {
            const list = this.buckets.get(k);
            if (list) list.push(s);
            else this.buckets.set(k, [s]);
          },
        );
      }
    });
  }

  private each(x0: number, y0: number, x1: number, y1: number, fn: (key: string) => void) {
    const s = this.size;
    for (let gx = Math.floor(x0 / s); gx <= Math.floor(x1 / s); gx++)
      for (let gy = Math.floor(y0 / s); gy <= Math.floor(y1 / s); gy++) fn(`${gx},${gy}`);
  }

  /** Whether any of the outline might pass through the box. */
  touches(b: Box, pad = 1e-6): boolean {
    let hit = false;
    this.each(b.minX - pad, b.minY - pad, b.maxX + pad, b.maxY + pad, (k) => {
      if (hit) return;
      for (const s of this.buckets.get(k) ?? []) {
        const { a, b: c } = this.segs[s]!;
        if (
          Math.max(a.x, c.x) >= b.minX - pad &&
          Math.min(a.x, c.x) <= b.maxX + pad &&
          Math.max(a.y, c.y) >= b.minY - pad &&
          Math.min(a.y, c.y) <= b.maxY + pad
        ) {
          hit = true;
          return;
        }
      }
    });
    return hit;
  }

  /** The outline's nearest point within `radius`, with where it is along its ring. */
  nearest(p: Vec2, radius: number): { point: Vec2; dist: number; ring: number; at: number } | null {
    let best: { point: Vec2; dist: number; ring: number; at: number } | null = null;
    const seen = new Set<number>();
    this.each(p.x - radius, p.y - radius, p.x + radius, p.y + radius, (k) => {
      for (const s of this.buckets.get(k) ?? []) {
        if (seen.has(s)) continue;
        seen.add(s);
        const { a, b, ring, i } = this.segs[s]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
        const q = { x: a.x + dx * t, y: a.y + dy * t };
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d <= radius && (!best || d < best.dist)) best = { point: q, dist: d, ring, at: i + t };
      }
    });
    return best;
  }

  distance(p: Vec2, radius: number): number {
    return this.nearest(p, radius)?.dist ?? Infinity;
  }
}

/** The walls' segments, bucketed on a grid, to check a straight line against them. */
class WallIndex {
  private readonly buckets = new Map<string, [Vec2, Vec2][]>();
  private readonly ends = new Map<string, Vec2[]>();

  constructor(
    lines: Polyline[],
    private readonly size: number,
  ) {
    for (const l of lines) {
      const p = l.points;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1]!;
        const b = p[i]!;
        for (const k of this.keys(
          Math.min(a.x, b.x),
          Math.min(a.y, b.y),
          Math.max(a.x, b.x),
          Math.max(a.y, b.y),
        )) {
          const list = this.buckets.get(k);
          if (list) list.push([a, b]);
          else this.buckets.set(k, [[a, b]]);
        }
      }
      for (const e of [p[0]!, p[p.length - 1]!]) {
        const k = this.keys(e.x, e.y, e.x, e.y)[0]!;
        const list = this.ends.get(k);
        if (list) list.push(e);
        else this.ends.set(k, [e]);
      }
    }
  }

  private keys(x0: number, y0: number, x1: number, y1: number): string[] {
    const s = this.size;
    const out: string[] = [];
    for (let gx = Math.floor(x0 / s); gx <= Math.floor(x1 / s); gx++)
      for (let gy = Math.floor(y0 / s); gy <= Math.floor(y1 / s); gy++) out.push(`${gx},${gy}`);
    return out;
  }

  /** Whether the line from p to q crosses or touches a wall. */
  crosses(p: Vec2, q: Vec2): boolean {
    const side = (o: Vec2, a: Vec2, b: Vec2) =>
      (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const seen = new Set<[Vec2, Vec2]>();
    for (const k of this.keys(
      Math.min(p.x, q.x),
      Math.min(p.y, q.y),
      Math.max(p.x, q.x),
      Math.max(p.y, q.y),
    ))
      for (const seg of this.buckets.get(k) ?? []) {
        if (seen.has(seg)) continue;
        seen.add(seg);
        const [a, b] = seg;
        const d1 = side(a, b, p);
        const d2 = side(a, b, q);
        const d3 = side(p, q, a);
        const d4 = side(p, q, b);
        if (d1 * d2 <= 0 && d3 * d4 <= 0 && (d1 !== 0 || d2 !== 0)) return true;
      }
    return false;
  }

  /** Whether a wall ends within `radius` of the point. */
  endNear(p: Vec2, radius: number): boolean {
    for (const k of this.keys(p.x - radius, p.y - radius, p.x + radius, p.y + radius))
      for (const e of this.ends.get(k) ?? [])
        if (Math.hypot(e.x - p.x, e.y - p.y) <= radius) return true;
    return false;
  }
}

// --- grids ---

/** Edges from cell polygons: two cells meet where they share both ends of a side. */
function edgesFromPolygons(cells: Vec2[][]): Edge[] {
  const key = (p: Vec2) => `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)}`;
  const byKey = new Map<string, Edge>();
  const edges: Edge[] = [];
  cells.forEach((poly, c) => {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]!;
      const q = poly[(i + 1) % poly.length]!;
      const kp = key(p);
      const kq = key(q);
      const k = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
      const e = byKey.get(k);
      if (e && e.b < 0) e.b = c;
      else if (!e) {
        const edge = { a: c, b: -1, path: [p, q] };
        byKey.set(k, edge);
        edges.push(edge);
      }
    }
  });
  return edges;
}

function squareGrid(box: Box, cell: number, aligned: boolean): Grid {
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  let cols: number;
  let rows: number;
  let cw = cell;
  let ch = cell;
  let x0: number;
  let y0: number;
  if (aligned) {
    // Fit a whole number of cells into the rectangle exactly.
    cols = Math.max(2, Math.round(w / cell));
    rows = Math.max(2, Math.round(h / cell));
    cw = w / cols;
    ch = h / rows;
    x0 = box.minX;
    y0 = box.minY;
  } else {
    cols = Math.ceil(w / cell) + 1;
    rows = Math.ceil(h / cell) + 1;
    x0 = (box.minX + box.maxX) / 2 - (cols * cell) / 2;
    y0 = (box.minY + box.maxY) / 2 - (rows * cell) / 2;
  }
  const cells: Vec2[][] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * cw;
      const y = y0 + r * ch;
      cells.push([
        { x, y },
        { x: x + cw, y },
        { x: x + cw, y: y + ch },
        { x, y: y + ch },
      ]);
    }
  return { cells, edges: edgesFromPolygons(cells) };
}

/** Pointy-top hexagons, `cell` across the flats. */
function hexGrid(box: Box, cell: number): Grid {
  const R = cell / Math.sqrt(3);
  const dy = 1.5 * R;
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const halfCols = Math.ceil((box.maxX - box.minX) / 2 / cell) + 1;
  const halfRows = Math.ceil((box.maxY - box.minY) / 2 / dy) + 1;
  const corners = Array.from({ length: 6 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 3;
    return { x: R * Math.cos(a), y: R * Math.sin(a) };
  });
  const cells: Vec2[][] = [];
  for (let r = -halfRows; r <= halfRows; r++)
    for (let c = -halfCols; c <= halfCols; c++) {
      const x = cx + cell * (c + (Math.abs(r) % 2) / 2);
      const y = cy + r * dy;
      cells.push(corners.map((k) => ({ x: x + k.x, y: y + k.y })));
    }
  return { cells, edges: edgesFromPolygons(cells) };
}

/** Alternating up and down triangles, `cell` apart (their inscribed circles `cell` across). */
function triangleGrid(box: Box, cell: number, aligned: boolean): Grid {
  const W = box.maxX - box.minX;
  const H = box.maxY - box.minY;
  let s = cell * Math.sqrt(3);
  let h = 1.5 * cell;
  let rows: number;
  let cols: number;
  let x0: number;
  let y0: number;
  if (aligned) {
    // The triangle shape (apex top middle, base along the bottom) cut into a whole number of
    // rows, the cells stretched to its proportions so their sides follow its sides.
    rows = Math.max(2, Math.round(H / h));
    h = H / rows;
    s = W / rows;
    // Row 0's up triangle number 2·rows has its apex in the middle.
    cols = 4 * rows + 2;
    x0 = (box.minX + box.maxX) / 2 - ((2 * rows + 1) * s) / 2;
    y0 = box.minY;
  } else {
    cols = Math.ceil(W / (s / 2)) + 3;
    rows = Math.ceil(H / h) + 1;
    x0 = (box.minX + box.maxX) / 2 - ((cols + 1) * s) / 4;
    y0 = (box.minY + box.maxY) / 2 - (rows * h) / 2;
  }
  const cells: Vec2[][] = [];
  for (let r = 0; r < rows; r++) {
    const top = y0 + r * h;
    const bottom = top + h;
    for (let k = 0; k < cols; k++) {
      const x = (n: number) => x0 + (n * s) / 2;
      cells.push(
        (k + r) % 2 === 0
          ? [
              { x: x(k + 1), y: top },
              { x: x(k + 2), y: bottom },
              { x: x(k), y: bottom },
            ]
          : [
              { x: x(k), y: top },
              { x: x(k + 2), y: top },
              { x: x(k + 1), y: bottom },
            ],
      );
    }
  }
  return { cells, edges: edgesFromPolygons(cells) };
}

/**
 * Rings around the center, each split into sectors about a cell wide (a ring has the same number
 * as the one inside it, or twice as many). A disc in the middle. Stretched to `rx` × `ry`.
 */
function polarGrid(center: Vec2, rx: number, ry: number, cell: number, exact: boolean): Grid {
  const R = Math.max(rx, ry);
  const rings = exact ? Math.max(2, Math.round(R / cell)) : Math.max(2, Math.ceil(R / cell));
  const step = exact ? R / rings : cell;
  const sx = rx / R;
  const sy = ry / R;
  const at = (r: number, a: number): Vec2 => ({
    x: center.x + r * Math.cos(a) * sx,
    y: center.y + r * Math.sin(a) * sy,
  });
  // Arcs as short straight pieces, about 0.4 mm long (and at least every 6°).
  const arc = (r: number, a0: number, a1: number): Vec2[] => {
    const n = Math.max(
      1,
      Math.ceil(Math.max((Math.abs(a1 - a0) * r) / 0.4, Math.abs(a1 - a0) / 0.1)),
    );
    return Array.from({ length: n + 1 }, (_, i) => at(r, a0 + ((a1 - a0) * i) / n));
  };
  const counts: number[] = [1];
  for (let k = 1; k < rings; k++) {
    const prev = counts[k - 1]!;
    if (k === 1) counts.push(6);
    else counts.push(Math.floor((2 * Math.PI * (k + 0.5)) / prev) >= 2 ? prev * 2 : prev);
  }
  const first: number[] = [];
  const cells: Vec2[][] = [];
  const edges: Edge[] = [];
  const angle = (k: number, j: number) => -Math.PI / 2 + (2 * Math.PI * j) / counts[k]!;
  for (let k = 0; k < rings; k++) {
    first.push(cells.length);
    const r0 = k * step;
    const r1 = (k + 1) * step;
    if (k === 0) {
      cells.push(arc(r1, 0, 2 * Math.PI).slice(0, -1));
      continue;
    }
    for (let j = 0; j < counts[k]!; j++) {
      const a0 = angle(k, j);
      const a1 = angle(k, j + 1);
      cells.push([...arc(r1, a0, a1), ...arc(r0, a1, a0)]);
    }
  }
  for (let k = 1; k < rings; k++) {
    const n = counts[k]!;
    const r0 = k * step;
    const r1 = (k + 1) * step;
    for (let j = 0; j < n; j++) {
      const c = first[k]! + j;
      // Toward the inner ring.
      const parent = k === 1 ? 0 : first[k - 1]! + Math.floor((j * counts[k - 1]!) / n);
      edges.push({ a: c, b: parent, path: arc(r0, angle(k, j), angle(k, j + 1)) });
      // To the next sector of the same ring.
      const a = angle(k, j + 1);
      edges.push({ a: c, b: first[k]! + ((j + 1) % n), path: [at(r0, a), at(r1, a)] });
      // The outside.
      if (k === rings - 1) edges.push({ a: c, b: -1, path: arc(r1, angle(k, j), a) });
    }
  }
  return { cells, edges };
}

// --- the maze ---

/**
 * A maze filling `shape` (rings, nonzero rule, in mm). For the basic shapes pass `basic` with
 * the shape's box so the grid lines up with it exactly where it can.
 */
export function generateMaze(
  shapeIn: Shape,
  settings: MazeSettings,
  basic?: { shape: Exclude<MazeShape, 'custom'>; width: number; height: number },
): MazeResult {
  const empty = (cell: number): MazeResult => ({
    walls: [],
    solution: [],
    cells: 0,
    cell,
    capped: false,
  });
  const shape = normalizeShape(shapeIn);
  const area = shapeArea(shape);
  if (!shape.length || area <= 0) return empty(settings.cell);
  const box = ringBounds(shape);
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;

  // Cap the cell count, judged from the box the grid covers.
  let cell = Math.max(0.5, settings.cell);
  const perCell = settings.grid === 'hex' ? (Math.sqrt(3) / 2) * cell * cell : cell * cell;
  const coverArea = settings.grid === 'polar' ? Math.PI * ((w * w + h * h) / 4) : w * h;
  let capped = false;
  if (coverArea / perCell > MAZE_MAX_CELLS) {
    cell *= Math.sqrt(coverArea / perCell / MAZE_MAX_CELLS);
    capped = true;
  }

  const center = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  let grid: Grid;
  switch (settings.grid) {
    case 'square':
      grid = squareGrid(box, cell, basic?.shape === 'rectangle');
      break;
    case 'hex':
      grid = hexGrid(box, cell);
      break;
    case 'triangle':
      grid = triangleGrid(box, cell, basic?.shape === 'triangle');
      break;
    case 'polar':
      grid =
        basic?.shape === 'ellipse'
          ? polarGrid(center, w / 2, h / 2, cell, true)
          : polarGrid(center, Math.hypot(w, h) / 2, Math.hypot(w, h) / 2, cell, false);
      break;
  }

  const index = new OutlineIndex(shape, Math.max(cell, 1));
  const tester = new ShapeTester(shape, Math.max(cell / 2, 0.5));
  const eps = Math.max(0.02, cell * 0.01);

  // Cut each cell to the shape. A cell the outline cuts in two (where two parts of the shape
  // nearly touch) becomes a cell for each piece, so no way goes from one piece to the other.
  const cellPieces: Shape[] = [];
  const pieceFraction: number[] = [];
  const piecesOf: number[][] = grid.cells.map(() => []);
  grid.cells.forEach((poly, c) => {
    const b = ringBounds([poly]);
    let parts: Shape[];
    if (!index.touches(b)) {
      const mid = shapeCentroid([poly]) ?? poly[0]!;
      parts = tester.contains(mid) ? [[poly]] : [];
    } else {
      parts = separatePieces(intersectShapes([poly], shape));
    }
    const whole = Math.max(polygonArea(poly), 1e-12);
    for (const part of parts) {
      const f = Math.abs(shapeArea(part)) / whole;
      if (f <= 1e-9) continue;
      piecesOf[c]!.push(cellPieces.length);
      cellPieces.push(part);
      pieceFraction.push(f);
    }
  });
  const n = cellPieces.length;
  const kept = new Uint8Array(n);
  const fraction = Float64Array.from(pieceFraction);
  const centroid: Vec2[] = new Array(n);
  for (let c = 0; c < n; c++) {
    if (fraction[c]! < KEEP_FRACTION) continue;
    kept[c] = 1;
    centroid[c] = shapeCentroid(cellPieces[c]!) ?? cellPieces[c]![0]![0]!;
  }

  /** Whether a line runs along the outline (rather than across the inside). */
  const onOutline = (p: Vec2[]) => {
    const total = pathLength(p);
    return [0.2, 0.5, 0.8].every((t) => {
      let run = 0;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1]!;
        const b = p[i]!;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (run + d >= t * total) {
          const u = d ? (t * total - run) / d : 0;
          return index.distance({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, eps) <= eps;
        }
        run += d;
      }
      return index.distance(p[p.length - 1]!, eps) <= eps;
    });
  };

  // Cut each edge to the shape, and give each piece of it to the cell pieces on either side.
  // A piece along the outline is no way between cells: outside is on one side of it.
  /** The piece of grid cell `c` that `p` lies on the edge of. */
  const pieceAt = (c: number, p: Vec2) => {
    if (c < 0) return -1;
    const list = piecesOf[c]!;
    if (list.length < 2) return list[0] ?? -1;
    return list.reduce((best, i) =>
      ringsDistance(p, cellPieces[i]!) < ringsDistance(p, cellPieces[best]!) ? i : best,
    );
  };
  const edges: { a: number; b: number; full: number }[] = [];
  const inside: Vec2[][][] = [];
  for (const e of grid.edges) {
    const bounds = ringBounds([e.path]);
    const cut = !index.touches(bounds)
      ? tester.contains(midpoint(e.path))
        ? [e.path]
        : []
      : clipPolylinesToShape([{ points: e.path, closed: false }], shape, 'inside').map(
          (l) => l.points,
        );
    const byPair = new Map<string, number>();
    for (const piece of cut) {
      if (pathLength(piece) <= eps || onOutline(piece)) continue;
      const mid = midpoint(piece);
      const a = pieceAt(e.a, mid);
      const b = pieceAt(e.b, mid);
      if (a < 0 && b < 0) continue;
      const key = `${a},${b}`;
      let i = byPair.get(key);
      if (i === undefined) {
        i = edges.length;
        byPair.set(key, i);
        edges.push({ a: a < 0 ? b : a, b: a < 0 ? -1 : b, full: pathLength(e.path) });
        inside.push([]);
      }
      inside[i]!.push(piece);
    }
  }
  const adjacency: { edge: number; to: number }[][] = Array.from({ length: n }, () => []);
  edges.forEach((e, i) => {
    if (e.b < 0 || !kept[e.a] || !kept[e.b]) return;
    const len = inside[i]!.reduce((s, p) => s + pathLength(p), 0);
    if (len < PASSAGE_FRACTION * e.full) return;
    adjacency[e.a]!.push({ edge: i, to: e.b });
    adjacency[e.b]!.push({ edge: i, to: e.a });
  });

  // Separate parts (two shapes, or a neck too thin for a corridor) each get a maze of their own.
  const component = new Int32Array(n).fill(-1);
  const components: number[][] = [];
  for (let c = 0; c < n; c++) {
    if (!kept[c] || component[c]! >= 0) continue;
    const list = [c];
    component[c] = components.length;
    for (let i = 0; i < list.length; i++)
      for (const { to } of adjacency[list[i]!]!)
        if (component[to]! < 0) {
          component[to] = components.length;
          list.push(to);
        }
    components.push(list);
  }
  for (const list of components) if (list.length < 3) for (const c of list) kept[c] = 0;

  const random = seededRandom(settings.seed);
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;
  const open = new Uint8Array(edges.length);
  const solution: Polyline[] = [];
  /** Gaps in the outline: ring and position along it (segment index + fraction), and width. */
  const gaps: { ring: number; at: number; width: number }[] = [];
  const gapWidth = cell * 0.6;
  let cellCount = 0;

  const mazes = components.filter((list) => list.length >= 3);
  for (const list of mazes) {
    cellCount += list.length;
    // The spanning tree.
    const visited = new Uint8Array(n);
    const start = pick(list);
    visited[start] = 1;
    if (settings.style === 'winding') {
      const stack = [start];
      while (stack.length) {
        const c = stack[stack.length - 1]!;
        const next = adjacency[c]!.filter((a) => !visited[a.to]);
        if (!next.length) {
          stack.pop();
          continue;
        }
        const { edge, to } = pick(next);
        open[edge] = 1;
        visited[to] = 1;
        stack.push(to);
      }
    } else {
      const frontier = [...adjacency[start]!];
      while (frontier.length) {
        const i = Math.floor(random() * frontier.length);
        const { edge, to } = frontier[i]!;
        frontier[i] = frontier[frontier.length - 1]!;
        frontier.pop();
        if (visited[to]) continue;
        visited[to] = 1;
        open[edge] = 1;
        for (const a of adjacency[to]!) if (!visited[a.to]) frontier.push(a);
      }
    }
  }

  // A cell too little of which is inside isn't part of the maze: it opens into its neighbor
  // in the maze it shares the most edge with, as a small nook, rather than being shut away.
  const nook = new Map<number, { edge: number; len: number }>();
  edges.forEach((e, i) => {
    if (e.b < 0) return;
    const len = inside[i]!.reduce((t, p) => t + pathLength(p), 0);
    if (len <= eps) return;
    for (const [c, o] of [
      [e.a, e.b],
      [e.b, e.a],
    ] as const) {
      if (kept[c] || !kept[o] || !fraction[c]) continue;
      const best = nook.get(c);
      if (!best || len > best.len) nook.set(c, { edge: i, len });
    }
  });
  for (const { edge } of nook.values()) open[edge] = 1;

  // Walls: every edge the tree doesn't pass through, inside the shape (pieces along the outline
  // were left out above: the outline is drawn on its own).
  const pieces: Polyline[] = [];
  edges.forEach((_, i) => {
    if (open[i]) return;
    for (const p of inside[i]!) pieces.push({ points: p, closed: false });
  });
  const wallIndex = new WallIndex(pieces, Math.max(cell, 1));

  // The rings a door can go in: outer edges that face the real outside, not a hole's edge or an
  // island inside a hole (a door there would lead into a closed space).
  const facesOutside = shape.map(
    (r, i) =>
      signedArea(r) > 0 && !shape.some((o, j) => j !== i && new ShapeTester([o]).contains(r[0]!)),
  );

  for (const list of mazes) {
    // Distances along the tree, and the way back toward where they were measured from.
    const walk = (from: number) => {
      const dist = new Map<number, number>([[from, 0]]);
      const back = new Map<number, { cell: number; edge: number }>();
      const queue = [from];
      for (let i = 0; i < queue.length; i++) {
        const c = queue[i]!;
        for (const { edge, to } of adjacency[c]!)
          if (open[edge] && !dist.has(to)) {
            dist.set(to, dist.get(c)! + 1);
            back.set(to, { cell: c, edge });
            queue.push(to);
          }
      }
      return { dist, back };
    };

    // Cells that can open onto the outside, and where: the outline's nearest point, reached
    // without crossing a wall (perhaps through the cell's nook), and with no wall ending in
    // the doorway.
    const doors = new Map<number, NonNullable<ReturnType<OutlineIndex['nearest']>>>();
    for (const c of list) {
      const q = index.nearest(centroid[c]!, cell * 1.2);
      if (!q || !facesOutside[q.ring]) continue;
      if (wallIndex.crosses(centroid[c]!, q.point)) continue;
      if (wallIndex.endNear(q.point, gapWidth / 2 + eps)) continue;
      // And outside the door is outside: not another part of the shape just across the line.
      const o = centroid[c]!;
      const d = Math.hypot(q.point.x - o.x, q.point.y - o.y);
      if (d > 0) {
        const ux = (q.point.x - o.x) / d;
        const uy = (q.point.y - o.y) / d;
        const out = (t: number) => ({ x: q.point.x + ux * t, y: q.point.y + uy * t });
        if ([4 * eps, cell / 4, cell / 2, cell].some((t) => tester.contains(out(t)))) continue;
      }
      doors.set(c, q);
    }
    const doorCells = [...doors.keys()];
    const farthest = (dist: Map<number, number>, among: number[]) =>
      among.reduce((best, c) => ((dist.get(c) ?? -1) > (dist.get(best) ?? -1) ? c : best));

    let entrance: number;
    let exit: number;
    if (settings.start === 'center') {
      const mean = list.reduce((m, c) => ({ x: m.x + centroid[c]!.x, y: m.y + centroid[c]!.y }), {
        x: 0,
        y: 0,
      });
      mean.x /= list.length;
      mean.y /= list.length;
      entrance = list.reduce((best, c) =>
        Math.hypot(centroid[c]!.x - mean.x, centroid[c]!.y - mean.y) <
        Math.hypot(centroid[best]!.x - mean.x, centroid[best]!.y - mean.y)
          ? c
          : best,
      );
      if (!doorCells.length) continue;
      exit = farthest(walk(entrance).dist, doorCells);
    } else {
      if (doorCells.length < 2) continue;
      // Far apart along the way through, and on the page: doors at least half the maze's size
      // apart when there are such.
      const at = (c: number) => doors.get(c)!.point;
      const xs = doorCells.map((c) => at(c).x);
      const ys = doorCells.map((c) => at(c).y);
      const minApart =
        0.5 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      const others = (from: number) => {
        const rest = doorCells.filter((c) => c !== from);
        const apart = rest.filter(
          (c) => Math.hypot(at(c).x - at(from).x, at(c).y - at(from).y) >= minApart,
        );
        return apart.length ? apart : rest;
      };
      const first = farthest(walk(pick(doorCells)).dist, doorCells);
      exit = farthest(walk(first).dist, others(first));
      entrance = farthest(walk(exit).dist, others(exit));
    }
    for (const c of settings.start === 'center' ? [exit] : [entrance, exit]) {
      const q = doors.get(c)!;
      gaps.push({ ring: q.ring, at: q.at, width: gapWidth });
    }

    if (!settings.solution) continue;
    const { back } = walk(entrance);
    const cells: number[] = [exit];
    const via: number[] = [];
    while (cells[cells.length - 1] !== entrance) {
      const step = back.get(cells[cells.length - 1]!);
      if (!step) break;
      via.push(step.edge);
      cells.push(step.cell);
    }
    cells.reverse();
    via.reverse();
    const pts: Vec2[] = [];
    const lead = (c: number) => {
      const q = doors.get(c)!.point;
      const o = centroid[c]!;
      const d = Math.hypot(q.x - o.x, q.y - o.y) || 1;
      return [
        { x: q.x + ((q.x - o.x) / d) * cell * 0.5, y: q.y + ((q.y - o.y) / d) * cell * 0.5 },
        q,
      ];
    };
    if (settings.start === 'edge') pts.push(...lead(entrance));
    cells.forEach((c, i) => {
      if (i > 0) {
        const pieces = inside[via[i - 1]!]!;
        const longest = pieces.reduce((a, b) => (pathLength(b) > pathLength(a) ? b : a));
        pts.push(midpoint(longest));
      }
      pts.push(centroid[c]!);
    });
    pts.push(...lead(exit).reverse());
    solution.push({ points: smooth(pts), closed: false });
  }

  if (settings.outline) pieces.push(...outlineWithGaps(shape, gaps));

  return {
    walls: mergeTouching(pieces, 1e-3),
    solution,
    cells: cellCount,
    cell,
    capped,
  };
}

/** The outline's rings, cut open where the doors are. */
function outlineWithGaps(rings: Vec2[][], gaps: { ring: number; at: number; width: number }[]) {
  const out: Polyline[] = [];
  rings.forEach((ring, ri) => {
    const mine = gaps.filter((g) => g.ring === ri);
    if (!mine.length) {
      out.push({ points: ring, closed: true });
      return;
    }
    // Distance along the ring to the start of each point.
    const at = [0];
    for (let i = 1; i <= ring.length; i++) {
      const a = ring[i - 1]!;
      const b = ring[i % ring.length]!;
      at.push(at[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
    }
    const total = at[ring.length]!;
    const pos = (g: { at: number }) => {
      const i = Math.floor(g.at);
      return at[i]! + (at[i + 1]! - at[i]!) * (g.at - i);
    };
    const pointAt = (s: number): Vec2 => {
      s = ((s % total) + total) % total;
      let i = 0;
      while (i < ring.length - 1 && at[i + 1]! < s) i++;
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const d = at[i + 1]! - at[i]!;
      const t = d ? (s - at[i]!) / d : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    };
    const cuts = mine
      .map((g) => ({ from: pos(g) - g.width / 2, to: pos(g) + g.width / 2 }))
      .sort((a, b) => a.from - b.from);
    for (let k = 0; k < cuts.length; k++) {
      const from = cuts[k]!.to;
      let to = k + 1 < cuts.length ? cuts[k + 1]!.from : cuts[0]!.from + total;
      if (to <= from) continue;
      if (to - from > total) to = from + total;
      const pts: Vec2[] = [pointAt(from)];
      // Corners in between, walking forward (possibly past the ring's start).
      for (let lap = 0; lap < 3; lap++)
        for (let i = 0; i < ring.length; i++) {
          const s = at[i]! + lap * total;
          if (s > from && s < to) pts.push(ring[i]!);
        }
      pts.push(pointAt(to));
      out.push({ points: pts, closed: false });
    }
  });
  return out;
}

/** Rounds a line's corners (Chaikin, twice), keeping its ends where they are. */
function smooth(pts: Vec2[]): Vec2[] {
  let p = pts.filter(
    (q, i) => i === 0 || Math.hypot(q.x - pts[i - 1]!.x, q.y - pts[i - 1]!.y) > 1e-6,
  );
  for (let round = 0; round < 2; round++) {
    if (p.length < 3) return p;
    const next: Vec2[] = [p[0]!];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!;
      const b = p[i + 1]!;
      if (i > 0) next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      if (i < p.length - 2) next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(p[p.length - 1]!);
    p = next;
  }
  return p;
}
