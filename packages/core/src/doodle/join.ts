import type { Vec2 } from '../geometry/vec2';
import { isDoodleShape, type DoodleItem, type DoodleStroke } from './doodle';
import type { MirrorLine } from './mirror';

/**
 * Drawing an outline in several strokes: a new stroke that starts or ends where an open stroke
 * ends joins it, so they become one stroke. When the joined stroke's ends meet, it's closed,
 * like a shape drawn in one go.
 */

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

const strokeLength = (p: Vec2[]) => {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1]!, p[i]!);
  return l;
};

/** Whether a stroke closes by itself (its ends meet, and it's more than a dot). */
const closes = (p: Vec2[], gap: number) =>
  dist(p[0]!, p[p.length - 1]!) <= gap && strokeLength(p) > 3 * gap;

/** A hand-drawn stroke that's still open: the only kind that joins. */
const openStroke = (item: DoodleItem, gap: number): item is DoodleStroke =>
  !isDoodleShape(item) && !item.exact && item.points.length >= 2 && !closes(item.points, gap);

/** `b` added after `a`, which ends where b starts: b's start is kept, a's end dropped. */
const attach = (a: Vec2[], b: Vec2[]) => [...a.slice(0, -1), ...b];

/**
 * The items with a new stroke added: joined to the open strokes whose ends are within `gap` mm
 * of its ends (the nearest at each end). The joined stroke goes where the earliest of them was,
 * with its settings; when its ends meet, it's made exactly closed.
 */
export function addJoinedStroke(
  items: DoodleItem[],
  points: Vec2[],
  gap: number,
  /** The new stroke's mirror line, if it was drawn with the mirror on. */
  mirror?: MirrorLine,
): DoodleItem[] {
  const alone: DoodleStroke = { points, ...(mirror ? { mirror } : {}) };
  if (points.length < 2 || gap <= 0 || closes(points, gap)) return [...items, alone];
  const nearest = (p: Vec2, skip: number) => {
    let best: { i: number; atStart: boolean; d: number } | null = null;
    items.forEach((it, i) => {
      if (i === skip || !openStroke(it, gap)) return;
      for (const atStart of [true, false]) {
        const d = dist(p, atStart ? it.points[0]! : it.points[it.points.length - 1]!);
        if (d <= gap && (!best || d < best.d)) best = { i, atStart, d };
      }
    });
    return best as { i: number; atStart: boolean; d: number } | null;
  };

  let line = points;
  const used: number[] = [];
  // After the new stroke's end: a stroke that starts there, or one that ends there (reversed).
  const after = nearest(points[points.length - 1]!, -1);
  if (after) {
    const q = (items[after.i] as DoodleStroke).points;
    line = attach(line, after.atStart ? q : [...q].reverse());
    used.push(after.i);
  }
  // Before its start, unless that's the stroke just joined (then the line may close instead).
  const before = nearest(points[0]!, after?.i ?? -1);
  if (before) {
    const q = (items[before.i] as DoodleStroke).points;
    line = attach(before.atStart ? [...q].reverse() : q, line);
    used.push(before.i);
  }
  if (!used.length) return [...items, alone];
  if (closes(line, gap)) line = [...line.slice(0, -1), line[0]!];

  const first = Math.min(...used);
  const { settings } = items[first] as DoodleStroke;
  // The mirror line of the earliest that has one.
  const line0 =
    [...used]
      .sort((a, b) => a - b)
      .map((i) => (items[i] as DoodleStroke).mirror)
      .find(Boolean) ?? mirror;
  const joined: DoodleStroke = {
    points: line,
    ...(settings ? { settings } : {}),
    ...(line0 ? { mirror: line0 } : {}),
  };
  const out: DoodleItem[] = [];
  items.forEach((it, i) => {
    if (i === first) out.push(joined);
    else if (!used.includes(i)) out.push(it);
  });
  return out;
}
