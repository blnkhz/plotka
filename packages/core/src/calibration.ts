import { fillRegion } from './fills/apply';
import { differenceShapes, strokeOutline, unionShapes } from './geometry/polygon';
import type { Vec2 } from './geometry/vec2';
import type { FillSettings } from './model';
import { PAPER_PRESETS } from './page/paper';
import { HERSHEY_FONTS, layoutText, type TextFont } from './text/text';

/**
 * The calibration sheet: a page to plot at 100% that shows how true the plotter draws (a 100 mm
 * square, an 80 mm circle, lines 1 mm apart for backlash, sharp corners, tiny detail, pen
 * lifts), which line spacing suits the pen, and what the app's fills and lettering look like.
 * Everything is drawn as lines in mm, on an A4 or Letter page, inside 15 mm margins.
 */

export type CalibrationPaper = 'a4' | 'letter';

export const CALIBRATION_URL = 'https://plotka.app';

/** Margin all round, mm: the app's default page margin. */
const M = 15;

type Line = Vec2[];

const rect = (x: number, y: number, w: number, h: number): Line => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
  { x, y },
];

/** A circle as a closed line, about 0.05 mm from the true curve. */
const circle = (cx: number, cy: number, r: number): Line => {
  const n = Math.max(12, Math.ceil((2 * Math.PI) / Math.acos(1 - Math.min(0.05 / r, 1))));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
};

/** A rounded rectangle as a closed line. */
const roundRect = (x: number, y: number, w: number, h: number, r: number): Line => {
  const out: Line = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 12; i++) {
      const a = ((from + (i / 12) * 90) * Math.PI) / 180;
      out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  };
  corner(x + w - r, y + r, -90);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, 90);
  corner(x + r, y + r, 180);
  out.push({ ...out[0]! });
  return out;
};

/** A cubic Bézier from a to d, sampled. */
const bez = (a: Vec2, b: Vec2, c: Vec2, d: Vec2, n = 24): Line =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    };
  });

const fill = (rings: Line[], f: Partial<FillSettings> & Pick<FillSettings, 'type'>): Line[] =>
  fillRegion(
    { outer: rings, fillRule: 'evenodd' },
    { spacing: 0.6, angle: 45, inset: 0, connect: true, ...f },
  ).map((l) => (l.closed ? [...l.points, l.points[0]!] : l.points));

/**
 * The page's lines, built up from top to bottom in sections. Each section is a layer of its own,
 * plotted in turn, so the pen finishes one part of the page before it moves on (the optimiser
 * orders each layer's lines on its own).
 */
class Sheet {
  sections: { name: string; lines: Line[] }[] = [];
  section(name: string) {
    this.sections.push({ name, lines: [] });
  }
  add(...ls: Line[]) {
    if (!this.sections.length) this.section('Sheet');
    const lines = this.sections[this.sections.length - 1]!.lines;
    for (const l of ls) if (l.length > 1) lines.push(l);
  }
  /**
   * Text with its capitals `size` tall, the capitals' top at y. `x` is its left edge, middle or
   * right edge, as `align` says. Returns its width.
   */
  text(
    s: string,
    x: number,
    y: number,
    size: number,
    o: { font?: TextFont; align?: 'left' | 'center' | 'right' } = {},
  ): number {
    const t = layoutText(s, { font: o.font ?? 'sans', size });
    const dx = o.align === 'center' ? -t.width / 2 : o.align === 'right' ? -t.width : 0;
    for (const l of t.lines) {
      const pts = l.points.map((p) => ({ x: p.x + x + dx, y: p.y + y }));
      this.add(l.closed ? [...pts, pts[0]!] : pts);
    }
    return t.width;
  }
}

/**
 * The app's logo, `size` mm square, its top-left corner at (x, y): the tile's outline, and the
 * motif: its strokes one outline, filled solid, and the leaf's and dot's insides filled lighter.
 */
function logo(sheet: Sheet, x: number, y: number, size: number) {
  // The icon is 1024 units with the tile from 100 to 924; the motif is in its own units,
  // placed at (208, 197) and 15 times bigger.
  const k = size / 824;
  const at = (mx: number, my: number): Vec2 => ({
    x: x + (208 + 15 * mx - 100) * k,
    y: y + (197 + 15 * my - 100) * k,
  });
  sheet.add(roundRect(x, y, size, size, 185 * k));
  const curl = [
    ...bez(at(4, 36), at(4, 16), at(16, 4), at(30, 6)),
    ...bez(at(30, 6), at(38, 8), at(36, 20), at(28, 20)).slice(1),
    ...bez(at(28, 20), at(22, 20), at(22, 13), at(27, 13)).slice(1),
  ];
  const leaf = [
    ...bez(at(8, 34), at(14, 26), at(24, 26), at(34, 32)),
    ...bez(at(34, 32), at(26, 38), at(16, 38), at(8, 34)).slice(1),
  ];
  const c = at(12, 10);
  const dot = circle(c.x, c.y, 3 * 15 * k);
  // The dark ink: the strokes, 2.6 motif units wide, merged into one outline and filled solid.
  const w = 2.6 * 15 * k;
  const ink = [curl, leaf, dot]
    .map((l) => strokeOutline([l], w, 0.01))
    .reduce((a, b) => unionShapes(a, b));
  sheet.add(...ink.map((r) => [...r, r[0]!]));
  sheet.add(...fill(ink, { type: 'lines', spacing: 0.3, angle: 0 }));
  // The green insides of the leaf and the dot: inside the ink's outline, filled lighter.
  const green = differenceShapes(unionShapes([leaf], [dot]), ink);
  sheet.add(...fill(green, { type: 'lines', spacing: 0.6, angle: 45 }));
}

/** Short ticks every 5 mm (longer every 10) along the inside of a square's top and left edges. */
function ticks(sheet: Sheet, x: number, y: number, size: number) {
  for (let d = 5; d < size; d += 5) {
    const len = d % 10 === 0 ? 3 : 1.5;
    sheet.add([
      { x: x + d, y },
      { x: x + d, y: y + len },
    ]);
    sheet.add([
      { x, y: y + d },
      { x: x + len, y: y + d },
    ]);
  }
}

/** Lines 1 mm apart, drawn back and forth (as a zigzag of runs), `w` × `h` mm. */
function backlash(sheet: Sheet, x: number, y: number, w: number, h: number, vertical: boolean) {
  const run: Line = [];
  const n = Math.round(vertical ? w : h);
  for (let i = 0; i <= n; i++) {
    const fwd = i % 2 === 0;
    if (vertical) {
      const lx = x + i;
      run.push({ x: lx, y: fwd ? y : y + h }, { x: lx, y: fwd ? y + h : y });
    } else {
      const ly = y + i;
      run.push({ x: fwd ? x : x + w, y: ly }, { x: fwd ? x + w : x, y: ly });
    }
  }
  sheet.add(run);
}

/**
 * The calibration sheet for A4 or Letter paper, as SVG: the page's size, in mm, every line a
 * path (no fills: hatching is already drawn). Plot it at 100% (Fit: Original).
 */
export function calibrationSheet(paper: CalibrationPaper): string {
  const preset = PAPER_PRESETS.find((p) => p.id === paper)!;
  const W = preset.width;
  const H = preset.height;
  const sheet = new Sheet();
  const right = W - M;
  const inner = right - M;
  const label = 2.4;

  // Header: the logo, the title and the paper.
  sheet.section('Logo');
  logo(sheet, M, M, 20);
  sheet.section('Title');
  sheet.text('Plotka', M + 25, M + 1, 8, { font: 'sansBold' });
  sheet.section('Header');
  sheet.text(
    `Calibration sheet - ${preset.label}, ${fmt(W)} x ${fmt(H)} mm - plot at 100%`,
    M + 25,
    M + 13.5,
    3,
  );
  sheet.add([
    { x: M, y: M + 24 },
    { x: right, y: M + 24 },
  ]);

  // The 100 mm square, its diagonals and centre, and the 80 mm circle in it.
  sheet.section('Square and circle');
  const sq = 100;
  const sy = M + 29;
  sheet.add(rect(M, sy, sq, sq));
  sheet.add(
    [
      { x: M, y: sy },
      { x: M + sq, y: sy + sq },
    ],
    [
      { x: M + sq, y: sy },
      { x: M, y: sy + sq },
    ],
  );
  sheet.add(circle(M + sq / 2, sy + sq / 2, 40));
  sheet.add(circle(M + sq / 2, sy + sq / 2, 1));
  ticks(sheet, M, sy, sq);
  sheet.text('100 mm', M + sq / 2, sy + sq + 2.5, label, { align: 'center' });
  sheet.text('Square 100 x 100 mm, diagonals equal - circle 80 mm across', M, sy + sq + 7, label);

  // Beside the square: backlash, corners, small detail and pen lifts.
  sheet.section('Machine tests');
  const cx = M + sq + 8;
  const cw = right - cx;
  let y = sy;
  sheet.text('Backlash: lines 1 mm apart', cx, y, label);
  y += 5;
  const bw = (cw - 6) / 2;
  backlash(sheet, cx, y, bw, 16, false);
  backlash(sheet, cx + bw + 6, y, Math.floor(bw), 16, true);
  y += 22;
  sheet.text('Corners: sharp, no overshoot', cx, y, label);
  y += 5;
  const zig: Line = [];
  for (let i = 0; i <= 12; i++) zig.push({ x: cx + (i * cw) / 12, y: y + (i % 2 ? 0 : 10) });
  sheet.add(zig);
  y += 16;
  sheet.text('Detail: squares 4, 2, 1, 0.5 mm', cx, y, label);
  y += 5;
  let dx = cx;
  for (const s of [4, 2, 1, 0.5]) {
    sheet.add(rect(dx, y + 4 - s, s, s));
    dx += s + 4;
  }
  for (const r of [2, 1, 0.5]) {
    sheet.add(circle(dx + r, y + 4 - r, r));
    dx += 2 * r + 4;
  }
  y += 10;
  sheet.text('Pen lifts: every dash a full lift', cx, y, label);
  y += 5;
  // Short dashes, each its own pen down and up.
  for (let x = cx; x <= cx + cw + 1e-9; x += 2)
    sheet.add([
      { x, y },
      { x, y: y + 2.5 },
    ]);
  y += 9;
  sheet.text('Ruler: 50 mm', cx, y, label);
  y += 5;
  sheet.add([
    { x: cx, y: y + 3 },
    { x: cx + 50, y: y + 3 },
  ]);
  for (let i = 0; i <= 50; i++) {
    const len = i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1;
    sheet.add([
      { x: cx + i, y: y + 3 },
      { x: cx + i, y: y + 3 - len },
    ]);
  }
  for (let i = 0; i <= 50; i += 10)
    sheet.text(String(i), cx + i, y + 4.5, 1.8, { align: 'center' });

  // Line spacing for this pen: hatching at several spacings.
  sheet.section('Line spacing');
  // The sections below the square are about 6 mm apart, and the footer as far below the
  // lettering. On taller paper (A4) the room left over is shared equally between these gaps.
  y = sy + sq + 14;
  /** From the line-spacing label to the bottom of the lettering's last name. */
  const lower = 94.3;
  const footerLine = H - M - 6;
  const extra = Math.max(0, (footerLine - (y + lower) - 6) / 4);
  y += extra;
  sheet.text('Line spacing: the tightest that stays clean suits this pen', M, y, label);
  y += 5;
  const spacings = [0.4, 0.5, 0.6, 0.8, 1.0];
  const gap = 4;
  const sw = (inner - gap * (spacings.length - 1)) / spacings.length;
  spacings.forEach((s, i) => {
    const x = M + i * (sw + gap);
    const r = rect(x, y, sw, 9);
    sheet.add(r, ...fill([r], { type: 'lines', spacing: s, angle: 0 }));
    sheet.text(`${s} mm`, x + sw / 2, y + 11, 2, { align: 'center' });
  });

  // The app's fills.
  sheet.section('Fills');
  y += 19 + extra;
  sheet.text('Fills', M, y, label);
  y += 5;
  const fills: [string, Partial<FillSettings> & Pick<FillSettings, 'type'>][] = [
    ['Crosshatch', { type: 'crosshatch', spacing: 1.2 }],
    ['Waves', { type: 'waves', spacing: 1.2, angle: 0, amplitude: 1, wavelength: 6 }],
    ['Hexagons', { type: 'hexagons', spacing: 3 }],
    ['Spiral', { type: 'spiral', spacing: 1 }],
    ['Concentric', { type: 'concentric', spacing: 1, connect: false }],
    ['Flow', { type: 'flow', spacing: 1.2, noiseScale: 12, seed: 3 }],
    ['Stipple', { type: 'stipple', spacing: 1.2, seed: 3, dashLength: 0.8 }],
  ];
  const fw = (inner - gap * (fills.length - 1)) / fills.length;
  fills.forEach(([name, f], i) => {
    const x = M + i * (fw + gap);
    const shape = roundRect(x, y, fw, 14, 3);
    sheet.add(shape, ...fill([shape], f));
    sheet.text(name, x + fw / 2, y + 16, 2, { align: 'center' });
  });

  // "Plotka" in each Hershey style, each word (and its name) a layer of its own, so it's written
  // start to finish.
  sheet.section('Lettering');
  y += 23 + extra;
  sheet.text("Lettering: the single-stroke Hershey styles, and Thread, the app's own", M, y, label);
  y += 6;
  const fonts: { id: TextFont; name: string }[] = [
    ...HERSHEY_FONTS,
    { id: 'thread', name: 'Thread' },
    { id: 'threadOutline', name: 'Thread outline' },
    { id: 'threadGothic', name: 'Thread gothic outline' },
  ];
  const cols = 3;
  const colW = inner / cols;
  const at = (i: number) => ({ x: M + (i % cols) * colW, y: y + Math.floor(i / cols) * 13 });
  fonts.forEach((f, i) => {
    sheet.section(`Plotka in ${f.name}`);
    sheet.text('Plotka', at(i).x, at(i).y, 6, { font: f.id });
    sheet.text(f.name, at(i).x, at(i).y + 8.5, 1.8);
  });

  // Footer: the address, along the bottom margin.
  sheet.section('Footer');
  const fy = H - M - 3;
  sheet.add([
    { x: M, y: footerLine },
    { x: right, y: footerLine },
  ]);
  sheet.text('Made with Plotka', M, fy, 2.4);
  sheet.text(CALIBRATION_URL, right, fy, 2.4, { align: 'right' });

  const d = (l: Line) => 'M' + l.map((p) => `${round(p.x)} ${round(p.y)}`).join('L');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${fmt(W)}mm" height="${fmt(H)}mm" viewBox="0 0 ${fmt(W)} ${fmt(H)}">`,
    `<title>Plotka calibration sheet (${preset.label})</title>`,
    `<g fill="none" stroke="#1e2b24" stroke-width="0.3" stroke-linecap="round" stroke-linejoin="round">`,
    ...sheet.sections.flatMap((sec, i) => [
      `<g id="section-${i + 1}" inkscape:groupmode="layer" inkscape:label="${sec.name}">`,
      ...sec.lines.map((l) => `<path d="${d(l)}"/>`),
      '</g>',
    ]),
    '</g>',
    '</svg>',
  ].join('\n');
}

const round = (v: number) => Math.round(v * 1000) / 1000;
const fmt = (v: number) => String(Math.round(v * 10) / 10);
