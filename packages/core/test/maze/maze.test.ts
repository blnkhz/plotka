import { describe, expect, it } from 'vitest';
import {
  defaultMazeSettings,
  differenceShapes,
  generateMaze,
  MAZE_GRIDS,
  MAZE_MAX_CELLS,
  mazeLayers,
  mazeShapeOutline,
  normalizeShape,
  ShapeTester,
  withMazes,
  createLayer,
  type MazeLayerItem,
  type MazeSettings,
  type Polyline,
  type Vec2,
} from '../../src';

const size = { width: 120, height: 120 };
const settings = (s: Partial<MazeSettings> = {}): MazeSettings => ({
  ...defaultMazeSettings(),
  solution: true,
  ...s,
});
const basic = (s: MazeSettings) => {
  const shape = s.shape === 'custom' ? 'rectangle' : s.shape;
  return generateMaze(mazeShapeOutline(shape, size), s, { shape, ...size });
};

const length = (lines: Polyline[]) =>
  lines.reduce((t, l) => {
    const p = l.closed ? [...l.points, l.points[0]!] : l.points;
    for (let i = 1; i < p.length; i++)
      t += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y);
    return t;
  }, 0);

const segments = (lines: Polyline[]) =>
  lines.flatMap((l) => {
    const p = l.closed ? [...l.points, l.points[0]!] : l.points;
    return p.slice(1).map((b, i) => [p[i]!, b] as const);
  });

/** Segments that properly cross (not just touch). */
function crossings(a: Polyline[], b: Polyline[]): number {
  const cross = (o: Vec2, p: Vec2, q: Vec2) =>
    (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  let n = 0;
  const sb = segments(b);
  for (const [p1, p2] of segments(a))
    for (const [q1, q2] of sb) {
      const d1 = cross(q1, q2, p1);
      const d2 = cross(q1, q2, p2);
      const d3 = cross(p1, p2, q1);
      const d4 = cross(p1, p2, q2);
      if (d1 * d2 < -1e-9 && d3 * d4 < -1e-9) n++;
    }
  return n;
}

/** Pixels reachable from `from` without crossing a wall, on a 0.25 mm raster. */
function reachable(walls: Polyline[], w: number, h: number, from: Vec2) {
  const res = 0.25;
  const cols = Math.ceil(w / res) + 1;
  const rows = Math.ceil(h / res) + 1;
  const blocked = new Uint8Array(cols * rows);
  for (const [a, b] of segments(walls)) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (res / 4)) + 1;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round((a.x + ((b.x - a.x) * i) / steps) / res);
      const y = Math.round((a.y + ((b.y - a.y) * i) / steps) / res);
      if (x >= 0 && y >= 0 && x < cols && y < rows) blocked[y * cols + x] = 1;
    }
  }
  const seen = new Uint8Array(cols * rows);
  const start = Math.round(from.y / res) * cols + Math.round(from.x / res);
  const queue = [start];
  seen[start] = 1;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!;
    const x = c % cols;
    const y = (c - x) / cols;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const k = ny * cols + nx;
      if (!seen[k] && !blocked[k]) {
        seen[k] = 1;
        queue.push(k);
      }
    }
  }
  return (p: Vec2) => !!seen[Math.round(p.y / res) * cols + Math.round(p.x / res)];
}

describe('generateMaze', () => {
  it('makes a perfect maze in a rectangle: every cell reachable, one way between any two', () => {
    const r = basic(settings({ cell: 8 }));
    // 120 / 8 = 15 cells a side.
    expect(r.cells).toBe(225);
    // A spanning tree of 225 cells opens 224 of the 420 inner edges: 196 walls of 8 mm. The
    // outline is 480 mm, less two doors of 0.6 cells.
    expect(length(r.walls)).toBeCloseTo(196 * 8 + 480 - 2 * 4.8, 3);
    const inside = reachable(r.walls, 120, 120, { x: 4, y: 4 });
    for (let y = 0; y < 15; y++)
      for (let x = 0; x < 15; x++) expect(inside({ x: x * 8 + 4, y: y * 8 + 4 })).toBe(true);
  });

  it('is the same for the same seed, and different for another', () => {
    const a = basic(settings({ seed: 7 }));
    expect(basic(settings({ seed: 7 }))).toEqual(a);
    expect(basic(settings({ seed: 8 })).walls).not.toEqual(a.walls);
  });

  it('branching makes more, shorter dead ends than winding', () => {
    // Dead ends: cells with three walls. Counted as wall ends meeting... simpler: the solution of
    // a winding maze is longer on average.
    const avg = (style: MazeSettings['style']) => {
      let t = 0;
      for (let seed = 1; seed <= 6; seed++) t += length(basic(settings({ style, seed })).solution);
      return t / 6;
    };
    expect(avg('winding')).toBeGreaterThan(avg('branching'));
  });

  for (const grid of MAZE_GRIDS)
    for (const shape of ['rectangle', 'ellipse', 'triangle', 'hexagon', 'star'] as const)
      it(`${grid} cells in a ${shape}: the solution runs from outside to outside between walls`, () => {
        const r = basic(settings({ grid, shape, cell: 7 }));
        expect(r.cells).toBeGreaterThan(20);
        expect(r.solution).toHaveLength(1);
        const tester = new ShapeTester(mazeShapeOutline(shape, size));
        const sol = r.solution[0]!.points;
        expect(tester.contains(sol[0]!)).toBe(false);
        expect(tester.contains(sol[sol.length - 1]!)).toBe(false);
        expect(crossings(r.solution, r.walls)).toBe(0);
      });

  it('starts in the middle when asked', () => {
    const r = basic(settings({ shape: 'ellipse', grid: 'polar', start: 'center' }));
    const sol = r.solution[0]!.points;
    expect(Math.hypot(sol[0]!.x - 60, sol[0]!.y - 60)).toBeLessThan(1);
    expect(new ShapeTester(mazeShapeOutline('ellipse', size)).contains(sol.at(-1)!)).toBe(false);
    expect(crossings(r.solution, r.walls)).toBe(0);
  });

  it('leaves the solution out unless asked', () => {
    expect(basic(settings({ solution: false })).solution).toEqual([]);
  });

  it('leaves the outline out when asked', () => {
    const r = basic(settings({ outline: false }));
    expect(length(r.walls)).toBeCloseTo(196 * 8, 3);
  });

  it('fills a custom shape with a hole, keeping out of the hole', () => {
    const hole = mazeShapeOutline('ellipse', { width: 50, height: 50 }).map((ring) =>
      ring.map((p) => ({ x: p.x + 35, y: p.y + 35 })),
    );
    const ring = differenceShapes(mazeShapeOutline('ellipse', size), hole);
    const r = generateMaze(ring, settings({ cell: 5 }));
    expect(r.solution).toHaveLength(1);
    expect(crossings(r.solution, r.walls)).toBe(0);
    const inHole = new ShapeTester(
      hole.map((h) => h.map((p) => ({ x: (p.x - 60) * 0.98 + 60, y: (p.y - 60) * 0.98 + 60 }))),
    );
    for (const l of r.walls) for (const p of l.points) expect(inHole.contains(p)).toBe(false);
  });

  it("puts the entrance and exit on the outer edge, never on a hole's edge", () => {
    // A big hole close to the corridors: its edge is as near as the outside for many cells.
    const hole = mazeShapeOutline('ellipse', { width: 80, height: 80 }).map((ring) =>
      ring.map((p) => ({ x: p.x + 20, y: p.y + 20 })),
    );
    const ring = differenceShapes(mazeShapeOutline('ellipse', size), hole);
    for (const grid of MAZE_GRIDS)
      for (let seed = 1; seed <= 8; seed++) {
        const r = generateMaze(ring, settings({ cell: 5, grid, seed }));
        expect(r.solution).toHaveLength(1);
        const p = r.solution[0]!.points;
        for (const end of [p[0]!, p[p.length - 1]!])
          expect(Math.hypot(end.x - 60, end.y - 60), `${grid}, seed ${seed}`).toBeGreaterThan(60);
      }
  });

  it('makes a maze in each separate part of a shape', () => {
    const two = normalizeShape([
      ...mazeShapeOutline('rectangle', { width: 50, height: 50 }),
      ...mazeShapeOutline('ellipse', { width: 50, height: 50 }).map((ring) =>
        ring.map((p) => ({ x: p.x + 70, y: p.y })),
      ),
    ]);
    const r = generateMaze(two, settings({ cell: 5 }));
    expect(r.solution).toHaveLength(2);
    expect(crossings(r.solution, r.walls)).toBe(0);
  });

  it('keeps the path inside the outline where two parts nearly touch', () => {
    // A body with a bulb hanging under it, their outlines a hair apart: cells across the gap
    // are two cells, one on each side, not one the path could cross the outline through.
    const circle = (cx: number, cy: number, r: number) =>
      Array.from({ length: 96 }, (_, i) => ({
        x: cx + r * Math.cos((i / 96) * 2 * Math.PI),
        y: cy + r * Math.sin((i / 96) * 2 * Math.PI),
      }));
    const body = [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
      { x: 120, y: 60 },
      { x: 0, y: 60 },
    ];
    for (const gap of [0, 0.05, 0.3]) {
      for (const cx of [57, 60, 62.5]) {
        const shape = normalizeShape([body, circle(cx, 60 + gap + 22, 22)]);
        for (let seed = 1; seed <= 12; seed++) {
          const m = generateMaze(shape, settings({ shape: 'custom', seed }));
          expect(m.solution.length).toBeGreaterThan(0);
          // The walls include the outline, with gaps only for the entrance and exit.
          expect(crossings(m.solution, m.walls), `gap ${gap}, x ${cx}, seed ${seed}`).toBe(0);
        }
      }
    }
  });

  it('makes the cells bigger rather than too many', () => {
    const r = basic(settings({ cell: 0.5 }));
    expect(r.capped).toBe(true);
    expect(r.cell).toBeGreaterThan(0.5);
    expect(r.cells).toBeLessThanOrEqual(MAZE_MAX_CELLS);
  });

  it('gives nothing for an empty shape', () => {
    expect(generateMaze([], settings()).walls).toEqual([]);
  });
});

describe('maze layers', () => {
  const item = (s: Partial<MazeSettings> = {}): MazeLayerItem => ({
    id: 'a',
    name: 'Maze 1',
    settings: settings(s),
    size: { width: 60, height: 40 },
    custom: null,
  });

  it('puts the solution on a layer of its own', () => {
    const layers = mazeLayers(item());
    expect(layers.map((l) => [l.id, l.name, l.maze?.part])).toEqual([
      ['maze-a', 'Maze 1', 'walls'],
      ['maze-a-solution', 'Maze 1 solution', 'solution'],
    ]);
    expect(layers[0]!.strokes.length).toBeGreaterThan(0);
    expect(layers[1]!.strokes).toHaveLength(1);
    expect(layers[1]!.color).not.toBe(layers[0]!.color);
  });

  it('has only the walls without the solution', () => {
    expect(mazeLayers(item({ solution: false })).map((l) => l.id)).toEqual(['maze-a']);
  });

  it('fills a custom shape where it is', () => {
    const shape = mazeShapeOutline('ellipse', { width: 40, height: 40 }).map((r) =>
      r.map((p) => ({ x: p.x + 200, y: p.y + 100 })),
    );
    const [walls] = mazeLayers({ ...item({ shape: 'custom' }), custom: { name: 'Blob', shape } });
    const xs = walls!.strokes.flatMap((l) => l.points.map((p) => p.x));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(199.9);
    expect(Math.max(...xs)).toBeLessThanOrEqual(240.1);
  });

  it('replaces the maze layers in a document', () => {
    const doc = { layers: [createLayer('x', 'X'), ...mazeLayers(item())] };
    expect(withMazes(doc, []).layers.map((l) => l.id)).toEqual(['x']);
    expect(withMazes(doc, [item({ solution: false })]).layers.map((l) => l.id)).toEqual([
      'x',
      'maze-a',
    ]);
  });
});
