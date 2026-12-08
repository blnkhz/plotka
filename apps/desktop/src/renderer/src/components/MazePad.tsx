import { useCallback, useDeferredValue, useEffect, useMemo, useRef } from 'react';
import {
  MAZE_SOLUTION_COLOR,
  mazeItemShape,
  mazeResult,
  layerClosedShape,
  type Layer,
  type MazeGrid,
  type MazeShape,
  type MazeStyle,
  type Polyline,
} from '@plotka/core';
import { useThemeKey } from '../lib/useThemeKey';
import { applyOverrides, useStore } from '../store';
import { NumberField, Row, Section } from './controls';
// Same layout as the doodle pad: header, stage, settings on the right.
import styles from './DoodlePad.module.css';

const SHAPES: { value: MazeShape; label: string }[] = [
  { value: 'rectangle', label: 'Rectangle' },
  { value: 'ellipse', label: 'Ellipse' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'star', label: 'Star' },
  { value: 'custom', label: 'From a layer' },
];

const GRIDS: { value: MazeGrid; label: string }[] = [
  { value: 'square', label: 'Squares' },
  { value: 'hex', label: 'Hexagons' },
  { value: 'triangle', label: 'Triangles' },
  { value: 'polar', label: 'Rings' },
];

const STYLE_HINTS: Record<MazeStyle, string> = {
  winding: 'Long, twisting corridors with few branches.',
  branching: 'Many short dead ends.',
};

/** Layers whose closed shapes a maze can fill (not text, and not other mazes). */
function useShapeLayers(): { id: string; name: string; layer: Layer }[] {
  const doc = useStore((s) => s.doc);
  const overrides = useStore((s) => s.layerOverrides);
  return useMemo(() => {
    if (!doc) return [];
    return applyOverrides(doc, overrides)
      .layers.filter((l) => !l.text && !l.maze && !l.passOf)
      .filter((l) => l.fills.some((f) => !f.knockout) || l.strokes.some((s) => s.closed))
      .map((l) => ({ id: l.id, name: l.name, layer: l }));
  }, [doc, overrides]);
}

/** Makes a maze: a shape, a grid and how its paths grow, with a live preview. */
export function MazePad() {
  const maze = useStore((s) => s.maze);
  const set = useStore((s) => s.setMazeSettings);
  const setMaze = useStore((s) => s.setMaze);
  const close = useStore((s) => s.closeMaze);
  const apply = useStore((s) => s.applyMaze);
  const { settings, size, custom, editing } = maze;
  const layers = useShapeLayers();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const takeLayer = useCallback(
    (id: string) => {
      const l = layers.find((x) => x.id === id);
      if (l) setMaze({ custom: { name: l.name, shape: layerClosedShape(l.layer) } });
    },
    [layers, setMaze],
  );

  // Big mazes take a moment: typing and dragging stay quick, the preview catches up.
  const item = useMemo(() => ({ settings, size, custom }), [settings, size, custom]);
  const shown = useDeferredValue(item);
  const result = useMemo(() => mazeResult(shown), [shown]);
  const outline = useMemo(() => mazeItemShape(shown), [shown]);
  const working = shown !== item;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [close]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d')!;
    const css = getComputedStyle(document.documentElement);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css.getPropertyValue('--canvas').trim() || '#e5e5e0';
    ctx.fillRect(0, 0, w, h);
    if (!outline?.length) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of outline)
      for (const p of r) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
    // A margin for the solution's ends, which reach out past the doors.
    const m = result.cell;
    minX -= m;
    minY -= m;
    maxX += m;
    maxY += m;
    const pad = 24;
    const scale = Math.max(
      1e-6,
      Math.min((w - 2 * pad) / (maxX - minX), (h - 2 * pad) / (maxY - minY)),
    );
    const ox = (w - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = (h - (maxY - minY) * scale) / 2 - minY * scale;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    ctx.fillStyle = css.getPropertyValue('--paper').trim() || '#fff';
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
    const stroke = (lines: Polyline[], color: string) => {
      const path = new Path2D();
      for (const l of lines) {
        path.moveTo(l.points[0]!.x, l.points[0]!.y);
        for (let i = 1; i < l.points.length; i++) path.lineTo(l.points[i]!.x, l.points[i]!.y);
        if (l.closed) path.closePath();
      }
      ctx.strokeStyle = color;
      ctx.stroke(path);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // A 0.4 mm pen, but never thinner than a screen pixel.
    ctx.lineWidth = Math.max(0.4, 1 / scale);
    // Without the outer wall, its line is shown faintly so the shape is still clear.
    if (!settings.outline) {
      ctx.globalAlpha = 0.15;
      stroke(
        outline.map((points) => ({ points, closed: true })),
        '#111',
      );
      ctx.globalAlpha = 1;
    }
    stroke(result.walls, '#111');
    if (settings.solution) stroke(result.solution, MAZE_SOLUTION_COLOR);
  }, [result, outline, settings.outline, settings.solution]);
  const themeKey = useThemeKey();
  useEffect(draw, [draw, themeKey]);
  // Redraw on resize with the latest draw, without re-observing (which draws again) on each change.
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);
  useEffect(() => {
    const ro = new ResizeObserver(() => drawRef.current());
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const needsShape = settings.shape === 'custom' && !custom;
  // The layer the custom shape came from, if it's still there under that name.
  const fromLayer = custom ? layers.find((l) => l.name === custom.name) : undefined;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Maze">
      <header className={styles.header}>
        <strong>Maze</strong>
        <span className={styles.muted} role="status">
          {needsShape
            ? 'Pick a layer with closed shapes.'
            : result.cells
              ? `${result.cells.toLocaleString()} cells${
                  result.solution.length > 1 ? ` · ${result.solution.length} separate mazes` : ''
                }`
              : 'No room for a maze: make the shape bigger or the corridors narrower.'}
        </span>
        {working && <span className={styles.working}>Working…</span>}
        <span className={styles.spacer} />
        <button onClick={close}>Cancel</button>
        <button className={styles.primary} disabled={!result.cells || working} onClick={apply}>
          {editing ? 'Update maze' : 'Add maze'}
        </button>
      </header>
      <div className={styles.body}>
        <div className={styles.stage} ref={wrapRef}>
          <canvas
            ref={canvasRef}
            data-testid="maze-canvas"
            className={working ? styles.stale : undefined}
          />
        </div>
        <aside className={styles.side}>
          <Section title="Shape" help="mazes#shape">
            <Row label="Shape">
              <select
                aria-label="Shape"
                value={settings.shape}
                onChange={(e) => {
                  const shape = e.target.value as MazeShape;
                  set({ shape });
                  // Start from the selected layer, or the first that has shapes.
                  if (shape === 'custom' && !custom) {
                    const sel = useStore.getState().selectedLayerId;
                    const first = layers.find((l) => l.id === sel) ?? layers[0];
                    if (first) takeLayer(first.id);
                  }
                }}
              >
                {SHAPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Row>
            {settings.shape === 'custom' ? (
              <>
                <Row label="Layer">
                  <select
                    aria-label="Layer"
                    value={fromLayer?.id ?? ''}
                    onChange={(e) => takeLayer(e.target.value)}
                    disabled={!layers.length}
                  >
                    {!fromLayer && (
                      <option value="" disabled>
                        {custom ? `${custom.name} (as taken)` : 'Pick a layer'}
                      </option>
                    )}
                    {layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </Row>
                {fromLayer && (
                  <Row label="">
                    <button
                      onClick={() => takeLayer(fromLayer.id)}
                      title="Update the maze to the layer's shapes as they are now, after you've changed them"
                    >
                      Refresh shape
                    </button>
                  </Row>
                )}
                {!layers.length && (
                  <p className={styles.note}>
                    No layer has closed shapes. Draw one with Add doodle…, or open an SVG with
                    closed shapes.
                  </p>
                )}
              </>
            ) : (
              <>
                <Row label="Width">
                  <NumberField
                    value={size.width}
                    min={10}
                    max={2000}
                    step={5}
                    suffix="mm"
                    onChange={(width) => setMaze({ size: { ...size, width } })}
                  />
                </Row>
                <Row label="Height">
                  <NumberField
                    value={size.height}
                    min={10}
                    max={2000}
                    step={5}
                    suffix="mm"
                    onChange={(height) => setMaze({ size: { ...size, height } })}
                  />
                </Row>
              </>
            )}
          </Section>
          <Section title="Cells" help="mazes#cells">
            <Row label="Cells">
              <select
                aria-label="Cells"
                value={settings.grid}
                onChange={(e) => set({ grid: e.target.value as MazeGrid })}
              >
                {GRIDS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </Row>
            <Row label="Corridor">
              <NumberField
                value={settings.cell}
                min={0.5}
                max={500}
                step={0.5}
                suffix="mm"
                title="How wide the paths are"
                onChange={(cell) => set({ cell })}
              />
            </Row>
            {result.capped && (
              <p className={styles.note} role="status">
                That many cells would take very long to plot: the corridors are{' '}
                {result.cell.toFixed(1)} mm instead.
              </p>
            )}
          </Section>
          <Section title="Paths" help="mazes#paths">
            <Row label="Style">
              <select
                aria-label="Style"
                value={settings.style}
                onChange={(e) => set({ style: e.target.value as MazeStyle })}
              >
                <option value="winding">Winding</option>
                <option value="branching">Branching</option>
              </select>
            </Row>
            <p className={styles.hint}>{STYLE_HINTS[settings.style]}</p>
            <Row label="Entrance">
              <select
                aria-label="Entrance"
                value={settings.start}
                onChange={(e) => set({ start: e.target.value as 'edge' | 'center' })}
              >
                <option value="edge">On the edge</option>
                <option value="center">In the middle</option>
              </select>
            </Row>
            <Row label="Layout">
              <NumberField
                value={settings.seed}
                min={1}
                max={999999}
                step={1}
                digits={0}
                title="The same number always gives the same maze"
                onChange={(seed) => set({ seed: Math.round(seed) })}
              />
              <button
                onClick={() => set({ seed: 1 + Math.floor(Math.random() * 999999) })}
                title="Make another maze with the same settings"
              >
                Shuffle
              </button>
            </Row>
          </Section>
          <Section title="Draw" help="mazes#draw">
            <Row label="">
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={settings.outline}
                  onChange={(e) => set({ outline: e.target.checked })}
                />
                Outer wall
              </label>
            </Row>
            <Row label="">
              <label
                className={styles.check}
                title="The way through, as a layer of its own: plot it with another pen, or not at all"
              >
                <input
                  type="checkbox"
                  checked={settings.solution}
                  onChange={(e) => set({ solution: e.target.checked })}
                />
                Solution (on its own layer)
              </label>
            </Row>
          </Section>
        </aside>
      </div>
    </div>
  );
}
