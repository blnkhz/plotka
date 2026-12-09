import { beforeEach, describe, expect, it } from 'vitest';
import {
  defaultDoodleSettings,
  defaultMazeSettings,
  layerBounds,
  layerClosedShape,
} from '@plotka/core';
import { selectedMaze, useStore } from '../src/renderer/src/store';

const st = () => useStore.getState();
const ids = () => st().doc?.layers.map((l) => l.id) ?? [];

const loop = Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2;
  return { x: 200 + 40 * Math.cos(a), y: 100 + 40 * Math.sin(a) };
});

beforeEach(() => {
  useStore.setState({
    source: null,
    doc: null,
    doodles: [],
    mazes: [],
    layerCopies: [],
    layerMode: 'auto',
    texts: [],
    layerOverrides: {},
    selectedLayerId: null,
    maze: {
      open: false,
      editing: null,
      settings: defaultMazeSettings(),
      size: { width: 150, height: 150 },
      custom: null,
    },
    doodle: {
      open: false,
      editing: null,
      draft: [],
      strokes: [],
      past: [],
      future: [],
      settings: defaultDoodleSettings(),
      size: { width: 150, height: 150 },
    },
  });
});

describe('mazes in the store', () => {
  it('adds a maze as a layer of its own, sized to the maze', () => {
    st().openMaze();
    st().setMaze({ size: { width: 80, height: 60 } });
    st().applyMaze();
    const [m] = st().mazes;
    expect(m!.name).toBe('Maze 1');
    expect(ids()).toEqual([`maze-${m!.id}`]);
    expect(st().selectedLayerId).toBe(`maze-${m!.id}`);
    expect(st().maze.open).toBe(false);
    expect(st().doc).toMatchObject({ width: 80, height: 60 });
    expect(st().doc!.layers[0]!.strokes.length).toBeGreaterThan(0);
  });

  it('puts the solution on a second layer, which can be taken away and brought back', () => {
    st().openMaze();
    st().setMazeSettings({ solution: true });
    st().applyMaze();
    const id = st().mazes[0]!.id;
    expect(ids()).toEqual([`maze-${id}`, `maze-${id}-solution`]);
    const solution = st().doc!.layers[1]!;
    expect(solution.name).toBe('Maze 1 solution');
    expect(solution.color).not.toBe(st().doc!.layers[0]!.color);
    st().selectLayer(`maze-${id}-solution`);
    st().setMazeSolution(id, false);
    expect(ids()).toEqual([`maze-${id}`]);
    expect(st().selectedLayerId).toBe(`maze-${id}`);
    st().setMazeSolution(id, true);
    expect(ids()).toEqual([`maze-${id}`, `maze-${id}-solution`]);
  });

  it('changes a maze in place, and the next new one gets another layout', () => {
    st().openMaze();
    st().applyMaze();
    const first = st().mazes[0]!;
    expect(st().maze.settings.seed).toBe(first.settings.seed + 1);
    st().openMaze(first.id);
    expect(st().maze.editing).toBe(first.id);
    expect(st().maze.settings).toBe(first.settings);
    st().setMazeSettings({ grid: 'hex' });
    st().applyMaze();
    expect(st().mazes).toHaveLength(1);
    expect(st().mazes[0]).toMatchObject({ id: first.id, name: 'Maze 1' });
    expect(st().mazes[0]!.settings.grid).toBe('hex');
    st().openMaze();
    st().applyMaze();
    expect(st().mazes.map((m) => m.name)).toEqual(['Maze 1', 'Maze 2']);
  });

  it('finds the maze of the selected layer, walls or solution', () => {
    st().openMaze();
    st().setMazeSettings({ solution: true });
    st().applyMaze();
    const id = st().mazes[0]!.id;
    expect(selectedMaze(st())?.id).toBe(id);
    st().selectLayer(`maze-${id}-solution`);
    expect(selectedMaze(st())?.id).toBe(id);
  });

  it('removes a maze with both its layers', () => {
    st().openMaze();
    st().setMazeSettings({ solution: true });
    st().applyMaze();
    st().removeMaze(st().mazes[0]!.id);
    expect(st().mazes).toEqual([]);
    expect(st().doc).toBeNull();
    expect(st().selectedLayerId).toBeNull();
  });

  it('duplicates a maze as a maze of its own', () => {
    st().openMaze();
    st().setMazeSettings({ solution: true });
    st().applyMaze();
    st().duplicateLayer(`maze-${st().mazes[0]!.id}`);
    expect(st().mazes.map((m) => m.name)).toEqual(['Maze 1', 'Maze 1 copy']);
    expect(st().selectedLayerId).toBe(`maze-${st().mazes[1]!.id}`);
    expect(ids()).toHaveLength(4);
  });

  it("fills a doodle's closed shape, where the doodle is", () => {
    st().openDoodle();
    st().setDoodleItems([{ points: loop }]);
    st().applyDoodle();
    const doodle = st().doc!.layers[0]!;
    st().openMaze();
    st().setMazeSettings({ shape: 'custom', cell: 5, solution: true });
    st().setMaze({ custom: { name: doodle.name, shape: layerClosedShape(doodle) } });
    st().applyMaze();
    const walls = st().doc!.layers.find((l) => l.maze?.part === 'walls')!;
    const b = layerBounds(walls);
    expect(b.minX).toBeGreaterThan(159);
    expect(b.maxX).toBeLessThan(241);
    expect(b.minY).toBeGreaterThan(59);
    expect(b.maxY).toBeLessThan(141);
    expect(st().doc!.layers.find((l) => l.maze?.part === 'solution')!.strokes).toHaveLength(1);
  });
});
