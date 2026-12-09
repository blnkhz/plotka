import { describe, expect, it } from 'vitest';
import {
  addJoinedStroke,
  defaultDoodleSettings,
  itemShape,
  primitiveStroke,
  shapeArea,
  type DoodleItem,
  type DoodleStroke,
  type Vec2,
} from '../../src';

const P = (x: number, y: number): Vec2 => ({ x, y });
const s = defaultDoodleSettings();
const pts = (it: DoodleItem) => (it as DoodleStroke).points;

describe('joining strokes that meet', () => {
  it('closes a square drawn in four strokes', () => {
    let items: DoodleItem[] = [];
    items = addJoinedStroke(items, [P(0, 0), P(40, 0)], 3);
    items = addJoinedStroke(items, [P(41, 1), P(40, 40)], 3);
    // Drawn the other way round: from the far corner back.
    items = addJoinedStroke(items, [P(0, 40), P(39, 41)], 3);
    expect(items).toHaveLength(1);
    expect(itemShape(items[0]!, s)).toBeNull();
    items = addJoinedStroke(items, [P(1, 39), P(1, 1)], 3);
    expect(items).toHaveLength(1);
    const p = pts(items[0]!);
    expect(p[0]).toEqual(p.at(-1));
    const shape = itemShape(items[0]!, { ...s, smoothing: 0, keepCorners: true });
    expect(Math.abs(shapeArea(shape!))).toBeGreaterThan(1400);
  });

  it('bridges two strokes with one between them', () => {
    let items: DoodleItem[] = [{ points: [P(0, 0), P(10, 0)] }, { points: [P(20, 0), P(30, 0)] }];
    items = addJoinedStroke(items, [P(10, 1), P(20, 1)], 3);
    expect(items).toHaveLength(1);
    expect(pts(items[0]!).at(0)).toEqual(P(0, 0));
    expect(pts(items[0]!).at(-1)).toEqual(P(30, 0));
  });

  it('closes a stroke with one that joins both its ends', () => {
    const arc = [P(0, 0), P(20, -20), P(40, 0)];
    const items = addJoinedStroke([{ points: arc }], [P(40, 1), P(20, 20), P(1, 1)], 3);
    expect(items).toHaveLength(1);
    expect(pts(items[0]!)[0]).toEqual(pts(items[0]!).at(-1));
  });

  it('keeps strokes apart that end farther away, and leaves shapes and closed strokes alone', () => {
    const square = primitiveStroke('rectangle', P(0, 0), P(20, 20));
    const loop = { points: [P(50, 0), P(70, 0), P(70, 20), P(50, 1)] };
    const far = { points: [P(100, 0), P(110, 0)] };
    const items: DoodleItem[] = [square, loop, far];
    const next = addJoinedStroke(items, [P(0, 0), P(-20, -20)], 3);
    expect(next).toEqual([...items, { points: [P(0, 0), P(-20, -20)] }]);
    expect(addJoinedStroke(items, [P(50, 0.5), P(40, 40)], 3)).toHaveLength(4);
    expect(addJoinedStroke(items, [P(115, 0), P(130, 0)], 3)).toHaveLength(4);
  });

  it('puts the joined stroke where the earliest was, with its settings', () => {
    const a = { points: [P(0, 0), P(10, 0)], settings: { smoothing: 5 } };
    const other = { points: [P(50, 50), P(60, 60)] };
    const items = addJoinedStroke([a, other], [P(10, 0), P(10, 10)], 3);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ settings: { smoothing: 5 } });
    expect(items[1]).toBe(other);
  });

  it("doesn't join with joining off (no gap)", () => {
    const items: DoodleItem[] = [{ points: [P(0, 0), P(10, 0)] }];
    expect(addJoinedStroke(items, [P(10, 0), P(20, 0)], 0)).toHaveLength(2);
  });
});
