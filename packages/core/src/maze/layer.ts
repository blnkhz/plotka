import { createLayer, type Layer } from '../model';
import { regionShape, unionShapes, type Shape } from '../geometry/polygon';
import { generateMaze, mazeShapeOutline, type MazeResult, type MazeSettings } from './maze';

/** A maze kept as layers of its own: how it's made, so it can be changed again. */
export type MazeLayerItem = {
  id: string;
  name: string;
  settings: MazeSettings;
  /** The basic shapes' box in mm, from the same top-left corner as the doodles' artboards. */
  size: { width: number; height: number };
  /**
   * With the `custom` shape: the closed shapes it fills (rings, nonzero rule, in the artwork's
   * mm) and the name of the layer they were taken from.
   */
  custom: { name: string; shape: Shape } | null;
};

/** Default colors: the walls in black, the solution in red so it stands out. */
export const MAZE_WALL_COLOR = '#000000';
export const MAZE_SOLUTION_COLOR = '#d62828';

/** The outline the maze fills, or null when its custom shape is missing. */
export function mazeItemShape(item: Pick<MazeLayerItem, 'settings' | 'size' | 'custom'>) {
  if (item.settings.shape === 'custom') return item.custom?.shape.length ? item.custom.shape : null;
  return mazeShapeOutline(item.settings.shape, item.size);
}

const results = new WeakMap<object, MazeResult>();

/** The maze for an item (worked out once per item object). */
export function mazeResult(item: Pick<MazeLayerItem, 'settings' | 'size' | 'custom'>): MazeResult {
  const cached = results.get(item);
  if (cached) return cached;
  const shape = mazeItemShape(item);
  const { settings, size } = item;
  const result = shape
    ? generateMaze(
        shape,
        settings,
        settings.shape === 'custom' ? undefined : { shape: settings.shape, ...size },
      )
    : { walls: [], solution: [], cells: 0, cell: settings.cell, capped: false };
  results.set(item, result);
  return result;
}

/** The ids of a maze's layers. */
export const mazeWallsId = (id: string) => `maze-${id}`;
export const mazeSolutionId = (id: string) => `maze-${id}-solution`;

const built = new WeakMap<MazeLayerItem, Layer[]>();

/**
 * A maze's layers: its walls, and (with Solution on) the way through as a second layer, so it
 * can be plotted with another pen or left out.
 */
export function mazeLayers(item: MazeLayerItem): Layer[] {
  const cached = built.get(item);
  if (cached) return cached;
  const r = mazeResult(item);
  const walls: Layer = {
    ...createLayer(mazeWallsId(item.id), item.name, MAZE_WALL_COLOR),
    strokes: r.walls,
    maze: { id: item.id, part: 'walls' },
  };
  const layers = [walls];
  if (item.settings.solution)
    layers.push({
      ...createLayer(mazeSolutionId(item.id), `${item.name} solution`, MAZE_SOLUTION_COLOR),
      strokes: r.solution,
      maze: { id: item.id, part: 'solution' },
    });
  built.set(item, layers);
  return layers;
}

/** The document with its maze layers replaced by those of `mazes` (after the others). */
export function withMazes<T extends { layers: Layer[] }>(
  doc: T,
  mazes: readonly MazeLayerItem[],
): T {
  return {
    ...doc,
    layers: [...doc.layers.filter((l) => !l.maze), ...mazes.flatMap(mazeLayers)],
  };
}

/** How far right and down a maze reaches, mm (for sizing a drawing with no file open). */
export function mazeExtent(item: MazeLayerItem): { width: number; height: number } {
  if (item.settings.shape !== 'custom') return item.size;
  let width = 0;
  let height = 0;
  for (const r of item.custom?.shape ?? [])
    for (const p of r) {
      width = Math.max(width, p.x);
      height = Math.max(height, p.y);
    }
  return { width, height };
}

/** The closed shapes of a layer, for a maze to fill: its filled areas and its closed lines. */
export function layerClosedShape(l: Layer): Shape {
  let shape: Shape = [];
  for (const f of l.fills) if (!f.knockout) shape = unionShapes(shape, regionShape(f));
  const rings = l.strokes.filter((s) => s.closed && s.points.length >= 3).map((s) => s.points);
  if (rings.length) shape = unionShapes(shape, regionShape({ outer: rings, fillRule: 'evenodd' }));
  return shape;
}
