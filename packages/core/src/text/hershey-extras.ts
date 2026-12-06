/**
 * Plotka's additions to the Hershey data, kept apart so hershey-data.ts stays as generated.
 *
 * Gothic's lowercase c and e end at the foot of the stem, with nothing at the bottom right, so
 * they look unfinished beside o, a and u. Each gets a short wedge rising from the foot, built
 * like the font's other heavy strokes from parallel lines, and one more unit of width for it.
 *
 * Coordinates are Hershey units as in the .jhf data (x from the glyph's centre, y down, baseline
 * at 9); `right` replaces the glyph's right edge.
 */
type Extra = { strokes: [number, number][][]; right?: number };

const GOTHIC_TAIL: Extra = {
  strokes: [
    [
      [-2, 9],
      [1, 8],
      [5, 6],
    ],
    [
      [1, 7],
      [5, 6],
    ],
    [
      [-1, 8.5],
      [4, 6.3],
    ],
  ],
  right: 7,
};

export const HERSHEY_EXTRAS: Partial<Record<string, Record<string, Extra>>> = {
  gothic: { c: GOTHIC_TAIL, e: GOTHIC_TAIL },
};
