import type { Vec2 } from '@plotka/core';

/**
 * A flat, chisel-like nib (Pilot Parallel and other broad-edge pens), for the preview: `width`
 * in mm, `angle` in degrees, measured counterclockwise from horizontal as seen on the paper.
 * The line is widest across the nib and thinnest along its edge.
 */
export type Nib = { width: number; angle: number };

/** Pilot Parallel Pen nib widths, mm. 3.0 and 4.5 mm aren't in every shop or set. */
export const PARALLEL_SIZES = [1.5, 2.4, 3.0, 3.8, 4.5, 6.0];

/** The usual italic pen angle. */
export const DEFAULT_NIB: Nib = { width: 3.8, angle: 45 };

/** The thinnest line the nib draws (along its edge), mm. */
export const HAIRLINE = 0.15;

/** Half the nib's edge as a vector on the paper (y points down). */
export function nibHalf(nib: Nib): Vec2 {
  const a = (nib.angle * Math.PI) / 180;
  return { x: (nib.width / 2) * Math.cos(a), y: -(nib.width / 2) * Math.sin(a) };
}

const cross = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x;

/** The band a segment p→q sweeps with half-edge h, wound counterclockwise (null if flat). */
function band(p: Vec2, q: Vec2, h: Vec2): Vec2[] | null {
  const area = cross({ x: q.x - p.x, y: q.y - p.y }, h);
  if (Math.abs(area) < 1e-12) return null;
  const quad = [
    { x: p.x + h.x, y: p.y + h.y },
    { x: q.x + h.x, y: q.y + h.y },
    { x: q.x - h.x, y: q.y - h.y },
    { x: p.x - h.x, y: p.y - h.y },
  ];
  return area > 0 ? quad : quad.reverse();
}

/**
 * The area the nib sweeps along a line: one quadrilateral per segment, all wound the same way,
 * so filling them together (nonzero) gives their union without holes where they overlap. Each
 * segment also gets a `hairline`-wide band, so lines along the nib's edge still show as fine
 * lines, like the real pen draws them.
 *
 * Simple but slow to fill for long, finely sampled lines: the preview uses `nibPolygons`, which
 * covers the same area with far fewer shapes. This is kept as the reference it's checked against.
 */
export function nibQuads(points: Vec2[], closed: boolean, nib: Nib, hairline = HAIRLINE): Vec2[][] {
  const h = nibHalf(nib);
  const pts = closed && points.length > 2 ? [...points, points[0]!] : points;
  const quads: Vec2[][] = [];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1]!;
    const q = pts[i]!;
    const nibBand = band(p, q, h);
    if (nibBand) quads.push(nibBand);
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (hairline > 0 && len > 0) {
      const n = {
        x: (-(q.y - p.y) / len) * (hairline / 2),
        y: ((q.x - p.x) / len) * (hairline / 2),
      };
      quads.push(band(p, q, n)!);
    }
  }
  return quads;
}

type PathSink = {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
};

/**
 * The same area as `nibQuads`, in far fewer shapes, all wound the same way (fill them together,
 * nonzero).
 *
 * - The nib's band: a run of segments that all cross the nib the same way (the line keeps moving
 *   to the same side of the nib's edge) sweeps exactly the area between the run shifted half a
 *   nib one way and half a nib the other, so each run is one polygon: the run moved by +h, then
 *   back along it moved by -h. A new run starts where the line turns back across the nib.
 * - The hairline: only where the nib's band is thinner than it (the line runs nearly along the
 *   nib's edge); elsewhere the band already covers it.
 */
export function nibPolygons(
  points: Vec2[],
  closed: boolean,
  nib: Nib,
  hairline = HAIRLINE,
): Vec2[][] {
  const h = nibHalf(nib);
  const pts = closed && points.length > 2 ? [...points, points[0]!] : points;
  const out: Vec2[][] = [];
  let run: Vec2[] = pts.length ? [pts[0]!] : [];
  let sign = 0;
  const flush = () => {
    if (sign !== 0 && run.length > 1) {
      const poly = [
        ...run.map((p) => ({ x: p.x + h.x, y: p.y + h.y })),
        ...run.map((p) => ({ x: p.x - h.x, y: p.y - h.y })).reverse(),
      ];
      // Wound like `band`: counterclockwise (in its sense) whichever way the run goes.
      out.push(sign > 0 ? poly : poly.reverse());
    }
  };
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1]!;
    const q = pts[i]!;
    const d = { x: q.x - p.x, y: q.y - p.y };
    const area = cross(d, h);
    const s = Math.abs(area) < 1e-12 ? 0 : Math.sign(area);
    if (s !== 0 && sign !== 0 && s !== sign) {
      flush();
      run = [p];
    }
    if (s !== 0) sign = s;
    run.push(q);
    const len = Math.hypot(d.x, d.y);
    // The band's thickness across this segment is 2·|d × h| / |d|.
    if (hairline > 0 && len > 0 && (2 * Math.abs(area)) / len < hairline) {
      const n = { x: (-d.y / len) * (hairline / 2), y: (d.x / len) * (hairline / 2) };
      out.push(band(p, q, n)!);
    }
  }
  flush();
  return out;
}

/** Adds the nib's swept area along a line to a canvas path (fill it with the nonzero rule). */
export function addNibPath(target: PathSink, points: Vec2[], closed: boolean, nib: Nib) {
  for (const poly of nibPolygons(points, closed, nib)) {
    target.moveTo(poly[0]!.x, poly[0]!.y);
    for (let i = 1; i < poly.length; i++) target.lineTo(poly[i]!.x, poly[i]!.y);
    target.closePath();
  }
}
