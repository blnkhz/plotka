import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useThemeKey } from '../lib/useThemeKey';
import {
  isDoodleShape,
  MAX_DOODLE_NOISE,
  addJoinedStroke,
  MIRROR_SNAP,
  mirrorShape,
  mirrorStroke,
  reflect,
  type MirrorLine,
  itemSettings,
  withItemSettings,
  withoutItemSettings,
  type DoodleSettings,
  moveItem,
  primitiveStroke,
  strokeNear,
  itemShape,
  itemStrokes,
  processItem,
  shapeContains,
  type BooleanOp,
  type DoodleItem,
  type DoodlePath,
  type Primitive,
  type Vec2,
} from '@plotka/core';
import { fileName, keyText } from '../lib/keys';
import { doodleSvg, useStore } from '../store';
import { NumberField, Row, Section, Segmented } from './controls';
import styles from './DoodlePad.module.css';

type Tool = 'draw' | 'erase' | 'select' | 'shape';

/** The shapes that can be placed, in the order of their buttons. */
const SHAPES: { kind: Primitive; label: string }[] = [
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'ellipse', label: 'Ellipse' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'hexagon', label: 'Hexagon' },
  { kind: 'star', label: 'Star' },
];
/** A shape's icon: the shape itself, as it will be placed. */
function ShapeIcon({ kind }: { kind: Primitive }) {
  const { points } = primitiveStroke(kind, { x: 2, y: 2 }, { x: 18, y: 18 });
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <polygon
        points={points.map((p) => `${p.x},${p.y}`).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The size of a shape placed with a click, mm. */
const CLICK_SHAPE = 30;
/** A press that moves less than this (mm) is a click. */
const CLICK_SLOP = 1;

/** The shape operations, in the order of their buttons. */
const OPS: { op: BooleanOp; label: string; title: string }[] = [
  { op: 'union', label: 'Merge', title: 'Join the selected shapes into one' },
  {
    op: 'subtract',
    label: 'Cut out',
    title: 'Cut the shapes drawn later out of the one drawn first',
  },
  { op: 'intersect', label: 'Keep overlap', title: 'Keep only where all of them overlap' },
  { op: 'exclude', label: 'Remove overlap', title: 'Keep everything except where they overlap' },
];
/** Eraser reach, mm. */
const ERASE_RADIUS = 2;
/** Grid spacing on the artboard, mm. */
const GRID = 10;
/** The mirror line's handles: drawn this big, and grabbed this close, px. */
const HANDLE_RADIUS = 6;
const HANDLE_REACH = 12;

/** The mirror as last set: it stays the same the next time the pad opens. */
let lastMirror = { on: false, angle: 90 };
/** Join strokes that meet, as last set. */
let lastJoin = true;

/** Where the mirror line's two handles are: toward the artboard's edges, on the line. */
function mirrorHandles(m: MirrorLine, size: { width: number; height: number }): Vec2[] {
  const r = 0.42 * Math.min(size.width, size.height);
  const a = (m.angle * Math.PI) / 180;
  const d = { x: Math.cos(a) * r, y: Math.sin(a) * r };
  return [
    { x: m.center.x - d.x, y: m.center.y - d.y },
    { x: m.center.x + d.x, y: m.center.y + d.y },
  ];
}

/** Freehand drawing that turns into clean vectors (lines or Bézier curves). */
export function DoodlePad() {
  const doodle = useStore((s) => s.doodle);
  const setDoodle = useStore((s) => s.setDoodle);
  const close = useStore((s) => s.closeDoodle);
  const doodles = useStore((s) => s.doodles);
  const setDoodleSettings = useStore((s) => s.setDoodleSettings);
  const applyDoodle = useStore((s) => s.applyDoodle);
  const { strokes, past, future, settings, size, editing } = doodle;
  const editedName = useStore(
    (s) =>
      s.layerOverrides[`doodle-${editing}`]?.name ?? s.doodles.find((d) => d.id === editing)?.name,
  );
  const [tool, setTool] = useState<Tool>('draw');
  const [shapeKind, setShapeKind] = useState<Primitive>('rectangle');
  const [showRaw, setShowRaw] = useState(true);
  const [showOthers, setShowOthers] = useState(true);
  const [saved, setSaved] = useState<string | null>(null);
  const [mirror, setMirrorState] = useState(lastMirror);
  const setMirror = (patch: Partial<typeof mirror>) =>
    setMirrorState((m) => (lastMirror = { ...m, ...patch }));
  /** The mirror line through the middle of the artboard, when it's on. */
  const mirrorLine: MirrorLine | null = mirror.on
    ? { center: { x: size.width / 2, y: size.height / 2 }, angle: mirror.angle }
    : null;
  const [join, setJoinState] = useState(lastJoin);
  const setJoin = (on: boolean) => setJoinState((lastJoin = on));
  /** The mirror line's handle being dragged to turn it. */
  const turning = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const live = useRef<Vec2[] | null>(null);
  /** The shape being dragged out: its opposite corners. */
  const liveShape = useRef<{ a: Vec2; b: Vec2 } | null>(null);
  /** The selected items being dragged, and how far they've gone. */
  const moving = useRef<{
    ids: number[];
    from: Vec2;
    dx: number;
    dy: number;
    /** A plain click on this one, without dragging, selects only it. */
    pressed: number | null;
  } | null>(null);
  /** The pointer drawing or erasing right now (tracked ourselves; capture can be lost). */
  const activePointer = useRef<number | null>(null);
  const view = useRef({ scale: 1, x: 0, y: 0 });

  // One entry per item (null if nothing is left of it), so indices match `strokes`.
  const processed = useMemo(
    () => strokes.map((s) => processItem(s, settings)),
    [strokes, settings],
  );
  // The other doodle layers, as a guide for drawing this one to fit them.
  const others = useMemo(
    () =>
      doodles
        .filter((d) => d.id !== editing)
        .flatMap((d) => d.strokes.map((s) => processItem(s, d.settings))),
    [doodles, editing],
  );
  const shapes = useMemo(() => strokes.map((s) => itemShape(s, settings)), [strokes, settings]);
  // The count is of the clean curves or lines: noise only cuts them into fine pieces.
  const clean = useMemo(
    () =>
      strokes.some((s) => itemSettings(s, settings).noise > 0)
        ? strokes.map((s) => processItem(s, settings, false))
        : null,
    [strokes, settings],
  );
  // Placed shapes aren't fitted, so they don't count towards "strokes → curves". Items can
  // have their own style: curves and lines are counted apart.
  const counts = { curves: 0, lines: 0 };
  (clean ?? processed).forEach((p, i) => {
    if (!p || itemStrokes(strokes[i]!).every((s) => s.exact)) return;
    if (p.kind === 'curves') counts.curves += p.curves.length;
    else if (itemSettings(strokes[i]!, settings).style === 'curves' && p.kind === 'shape')
      // A combined shape of curves is drawn as fine lines: count its points as curves.
      counts.curves += p.rings.reduce((m, r) => m + r.length, 0);
    else
      counts.lines +=
        p.kind === 'shape' ? p.rings.reduce((m, r) => m + r.length, 0) : p.points.length - 1;
  });
  const segments =
    counts.curves && counts.lines
      ? `${counts.curves} curves, ${counts.lines} lines`
      : counts.lines || (!counts.curves && settings.style === 'lines')
        ? `${counts.lines} lines`
        : `${counts.curves} curves`;

  const setStrokes = useStore((s) => s.setDoodleItems);
  // Selected items (indices), for the version of the doodle they were picked in: any other
  // change (a stroke, undo...) clears the selection.
  const [selection, setSelection] = useState<{ items: DoodleItem[]; ids: number[] }>({
    items: strokes,
    ids: [],
  });
  const selected = useMemo(
    () => (selection.items === strokes ? selection.ids : []),
    [selection, strokes],
  );
  const select = (items: DoodleItem[], ids: number[]) => setSelection({ items, ids });
  const [note, setNote] = useState<string | null>(null);
  // ⌘Z / ⇧⌘Z come through the app menu (Edit → Undo / Redo), which routes them here while
  // the pad is open.
  const undo = useStore((s) => s.doodleUndo);
  const redo = useStore((s) => s.doodleRedo);

  // --- drawing ---
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    view.current = artboardView(w, h, size);
    const { scale } = view.current;
    const ctx = canvas.getContext('2d')!;
    const css = getComputedStyle(document.documentElement);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css.getPropertyValue('--canvas').trim() || '#e5e5e0';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * view.current.x, dpr * view.current.y);
    const px = 1 / scale;
    ctx.fillStyle = css.getPropertyValue('--paper').trim() || '#fff';
    ctx.fillRect(0, 0, size.width, size.height);

    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = px;
    ctx.beginPath();
    for (let x = GRID; x < size.width; x += GRID) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size.height);
    }
    for (let y = GRID; y < size.height; y += GRID) {
      ctx.moveTo(0, y);
      ctx.lineTo(size.width, y);
    }
    ctx.stroke();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (showOthers && others.length) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = Math.max(0.4, 1.5 * px);
      ctx.beginPath();
      for (const p of others) if (p) tracePath(ctx, p);
      ctx.stroke();
    }
    if (showRaw) {
      ctx.strokeStyle = 'rgba(40,90,200,0.35)';
      ctx.lineWidth = 2 * px;
      ctx.beginPath();
      for (const s of strokes.flatMap(itemStrokes)) if (!s.exact) polyline(ctx, s.points);
      ctx.stroke();
    }
    // Processed result: what will be plotted.
    ctx.strokeStyle = '#111';
    ctx.lineWidth = Math.max(0.4, 1.5 * px);
    const drag = moving.current;
    processed.forEach((p, i) => {
      if (!p) return;
      ctx.save();
      if (drag?.ids.includes(i)) ctx.translate(drag.dx, drag.dy);
      ctx.beginPath();
      tracePath(ctx, p);
      const own = itemSettings(strokes[i]!, settings);
      const filled = p.closed && own.fillClosed;
      if (filled) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fill('evenodd');
      }
      // A filled shape without its outline shows as the tint only.
      if (!filled || own.keepOutlines) ctx.stroke();
      ctx.restore();
    });
    // Selected shapes: outlined in the accent colour.
    if (selected.length) {
      ctx.strokeStyle = css.getPropertyValue('--accent-text').trim() || '#2f6fde';
      ctx.lineWidth = 3 * px;
      ctx.setLineDash([6 * px, 4 * px]);
      for (const i of selected) {
        const p = processed[i];
        if (!p) continue;
        ctx.save();
        if (drag) ctx.translate(drag.dx, drag.dy);
        ctx.beginPath();
        tracePath(ctx, p);
        ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);
    }
    if (live.current) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = Math.max(0.4, 1.5 * px);
      ctx.beginPath();
      polyline(ctx, live.current);
      // The reflection, as it's drawn.
      if (mirrorLine)
        polyline(
          ctx,
          live.current.map((q) => reflect(q, mirrorLine)),
        );
      ctx.stroke();
    }
    if (liveShape.current) {
      const { a, b } = liveShape.current;
      ctx.strokeStyle = '#111';
      ctx.lineWidth = Math.max(0.4, 1.5 * px);
      const pts = primitiveStroke(shapeKind, a, b).points;
      ctx.beginPath();
      polyline(ctx, pts);
      ctx.closePath();
      const twin = mirrorLine && mirrorShape(pts, mirrorLine);
      if (twin) {
        polyline(ctx, twin);
        ctx.closePath();
      }
      ctx.stroke();
    }
    if (mirrorLine) {
      const accent = css.getPropertyValue('--accent-text').trim() || '#2f6fde';
      const a = (mirrorLine.angle * Math.PI) / 180;
      const far = size.width + size.height;
      const { center: c } = mirrorLine;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size.width, size.height);
      ctx.clip();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5 * px;
      ctx.setLineDash([8 * px, 6 * px]);
      ctx.beginPath();
      ctx.moveTo(c.x - Math.cos(a) * far, c.y - Math.sin(a) * far);
      ctx.lineTo(c.x + Math.cos(a) * far, c.y + Math.sin(a) * far);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = accent;
      for (const h of mirrorHandles(mirrorLine, size)) {
        ctx.beginPath();
        ctx.arc(h.x, h.y, HANDLE_RADIUS * px, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // mirrorLine is made from these on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    shapeKind,
    processed,
    strokes,
    others,
    selected,
    settings,
    showRaw,
    showOthers,
    size,
    mirror,
  ]);

  const themeKey = useThemeKey();
  useEffect(draw, [draw, themeKey]);
  useEffect(() => {
    const ro = new ResizeObserver(draw);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [draw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      const typing = (e.target as HTMLElement).closest('input, select, textarea') !== null;
      if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && selected.length) {
        e.preventDefault();
        setStrokes(strokes.filter((_, i) => !selected.includes(i)));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [close, selected, setStrokes, strokes]);

  const toMm = (e: { clientX: number; clientY: number }): Vec2 => {
    const r = canvasRef.current!.getBoundingClientRect();
    // From the canvas's current size, not the last redraw: the first press can come before it.
    const v = artboardView(r.width, r.height, size);
    return {
      x: Math.min(size.width, Math.max(0, (e.clientX - r.left - v.x) / v.scale)),
      y: Math.min(size.height, Math.max(0, (e.clientY - r.top - v.y) / v.scale)),
    };
  };
  const eraseAt = (p: Vec2) => {
    const { strokes } = useStore.getState().doodle;
    // A combined shape goes as a whole when any of its strokes is touched.
    const keep = strokes.filter(
      (it) => !itemStrokes(it).some((s) => strokeNear(s, p, ERASE_RADIUS)),
    );
    if (keep.length !== strokes.length) setStrokes(keep);
  };

  /** The topmost closed shape under the point. */
  const shapeAt = (p: Vec2): number | null => {
    for (let i = strokes.length - 1; i >= 0; i--) {
      const sh = shapes[i];
      if (sh?.length && shapeContains(sh, p)) return i;
    }
    return null;
  };
  /** Updates the selection for a click there. Returns it, and whether the click is on it. */
  const selectAt = (p: Vec2, add: boolean): { ids: number[]; hit: number | null } => {
    setNote(null);
    const i = shapeAt(p);
    const ids =
      i === null
        ? add
          ? selected
          : []
        : !add
          ? // Pressing one of several selected shapes keeps them all, to drag them together.
            selected.includes(i)
            ? selected
            : [i]
          : selected.includes(i)
            ? selected.filter((j) => j !== i)
            : [...selected, i];
    select(strokes, ids);
    return { ids, hit: i !== null && ids.includes(i) ? i : null };
  };
  /** Puts down a shape, selected and ready to be moved or combined. */
  const placeShape = (a: Vec2, b: Vec2) => {
    const click = Math.hypot(b.x - a.x, b.y - a.y) < CLICK_SLOP;
    // A click makes a shape around that point, kept on the artboard.
    const half = CLICK_SHAPE / 2;
    const cx = Math.min(Math.max(half, a.x), Math.max(half, size.width - half));
    const cy = Math.min(Math.max(half, a.y), Math.max(half, size.height - half));
    const stroke = click
      ? primitiveStroke(shapeKind, { x: cx - half, y: cy - half }, { x: cx + half, y: cy + half })
      : primitiveStroke(shapeKind, a, b);
    const twin = mirrorLine && mirrorShape(stroke.points, mirrorLine);
    const next = twin
      ? [
          ...strokes,
          { ...stroke, mirror: mirrorLine! },
          { points: twin, exact: true, mirror: mirrorLine! },
        ]
      : [...strokes, stroke];
    setStrokes(next);
    setTool('select');
    // Both selected, so they can be moved together or merged straight away.
    select(next, twin ? [next.length - 2, next.length - 1] : [next.length - 1]);
  };
  const combine = (op: BooleanOp) => {
    const ids = [...selected].sort((a, b) => a - b);
    // The combined shape takes the bottom shape's own settings, for all of it.
    const bottom = strokes[ids[0]!]!.settings;
    const shape: DoodleItem = {
      op,
      items: ids.map((i) => strokes[i]!),
      ...(bottom ? { settings: bottom } : {}),
    };
    if (!processItem(shape, settings)) {
      setNote(
        op === 'intersect' ? "These shapes don't overlap." : 'Nothing would be left of them.',
      );
      return;
    }
    setNote(null);
    // The result takes the place of the bottom shape.
    const next = strokes.filter((_, i) => !ids.includes(i));
    next.splice(ids[0]!, 0, shape);
    setStrokes(next);
    select(next, [ids[0]!]);
  };
  const single = selected.length === 1 ? strokes[selected[0]!] : undefined;
  const separate = () => {
    if (!single || !isDoodleShape(single)) return;
    const i = selected[0]!;
    // The combined shape's own settings went for all of it: the pieces keep them, so nothing
    // changes when it's separated.
    const pieces = single.items.map((it) =>
      single.settings ? withItemSettings(it, single.settings) : it,
    );
    const next = [...strokes.slice(0, i), ...pieces, ...strokes.slice(i + 1)];
    setStrokes(next);
    select(
      next,
      single.items.map((_, k) => i + k),
    );
  };
  // Settings belong to each item: the controls show and change the selected ones. With
  // nothing selected they change the doodle's, which every item follows (their own values for
  // that setting are dropped) and new items get.
  const shown = selected.length ? itemSettings(strokes[selected[0]!]!, settings) : settings;
  // One drag of a slider is one undo step.
  const gesture = useRef(false);
  const change = (patch: Partial<DoodleSettings>, dragging = false) => {
    const continuing = dragging && gesture.current;
    gesture.current = dragging;
    if (selected.length) {
      const next = strokes.map((it, i) =>
        selected.includes(i) ? withItemSettings(it, patch) : it,
      );
      setStrokes(next, continuing);
      // Keep the selection: it belongs to the item list, which just changed.
      select(next, selected);
      return;
    }
    setDoodleSettings(patch);
    const keys = Object.keys(patch) as (keyof DoodleSettings)[];
    const next = strokes.map((it) => withoutItemSettings(it, keys));
    if (next.some((it, i) => it !== strokes[i])) setStrokes(next, continuing);
  };
  const endGesture = () => {
    gesture.current = false;
  };
  const closedCount = shapes.filter((sh) => sh?.length).length;
  /** Whether anything was drawn with the mirror on (its noise can be mirrored). */
  const hasMirrored = strokes.some((it) => itemStrokes(it).some((s) => s.mirror));
  const drawn = strokes.flatMap(itemStrokes);
  const strokeCount = drawn.filter((s) => !s.exact).length;
  const placedCount = drawn.length - strokeCount;
  const shapesHint =
    tool === 'shape'
      ? 'Drag on the artboard to place it, or click for a 30 mm one. ⇧ keeps it even.'
      : tool !== 'select'
        ? 'Overlapping closed shapes can be combined: pick Select, then click them.'
        : selected.length >= 2
          ? `${selected.length} shapes selected.`
          : single
            ? isDoodleShape(single)
              ? 'A combined shape is selected. ⇧-click to add more, or Separate it.'
              : '1 shape selected. Drag to move it; ⇧-click to add more.'
            : closedCount < 2
              ? 'Place two shapes that overlap, or draw closed ones (end each where it started).'
              : 'Click closed shapes to select them; ⇧-click to add more.';

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Doodle">
      <header className={styles.header}>
        <strong>{editedName ?? 'New doodle'}</strong>
        <span className={styles.muted}>
          {(strokeCount > 0 || placedCount === 0) &&
            `${strokeCount} ${strokeCount === 1 ? 'stroke' : 'strokes'} → ${segments}`}
          {strokeCount > 0 && placedCount > 0 && ' · '}
          {placedCount > 0 && `${placedCount} ${placedCount === 1 ? 'shape' : 'shapes'}`}
        </span>
        <span className={styles.spacer} />
        {saved && <span className={styles.muted}>Saved {saved}</span>}
        <button
          disabled={!strokes.length}
          onClick={async () => {
            const path = await window.api.invoke(
              'file:saveText',
              'Doodle.svg',
              doodleSvg(useStore.getState().doodle),
              ['.svg'],
            );
            if (path) setSaved(fileName(path));
          }}
        >
          Save SVG…
        </button>
        <button onClick={close}>Cancel</button>
        <button
          className={styles.primary}
          disabled={!strokes.length && !editing}
          onClick={applyDoodle}
        >
          {doodles.find((d) => d.id === editing)?.strokes.length ? 'Update layer' : 'Use drawing'}
        </button>
      </header>
      <div className={styles.body}>
        <div className={styles.stage} ref={wrapRef}>
          <canvas
            ref={canvasRef}
            data-testid="doodle-canvas"
            className={
              tool === 'erase' ? styles.erase : tool === 'select' ? styles.select : styles.draw
            }
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              activePointer.current = e.pointerId;
              // A mirror handle: turn the line, whatever the tool.
              if (mirrorLine) {
                const r = canvasRef.current!.getBoundingClientRect();
                const { scale } = artboardView(r.width, r.height, size);
                const p = toMm(e);
                if (
                  mirrorHandles(mirrorLine, size).some(
                    (h) => Math.hypot(h.x - p.x, h.y - p.y) * scale <= HANDLE_REACH,
                  )
                ) {
                  turning.current = true;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Moves over the canvas still turn it.
                  }
                  return;
                }
              }
              // Capture keeps the stroke going if the pointer leaves the canvas; it's a bonus,
              // not what decides whether a move belongs to the stroke.
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Not available: moves over the canvas still draw.
              }
              if (tool === 'select') {
                const from = toMm(e);
                const { ids, hit } = selectAt(from, e.shiftKey);
                if (hit !== null)
                  moving.current = { ids, from, dx: 0, dy: 0, pressed: e.shiftKey ? null : hit };
                else activePointer.current = null;
                return;
              }
              if (tool === 'shape') {
                const a = toMm(e);
                liveShape.current = { a, b: a };
                draw();
                return;
              }
              if (tool === 'erase') eraseAt(toMm(e));
              else live.current = [toMm(e)];
              draw();
            }}
            onPointerMove={(e) => {
              if (activePointer.current !== e.pointerId) return;
              if (turning.current && mirrorLine) {
                const p = toMm(e);
                const { center: c } = mirrorLine;
                let angle = (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI;
                // ⇧ snaps to 15° steps.
                if (e.shiftKey) angle = Math.round(angle / 15) * 15;
                setMirror({ angle: Math.round((((angle % 180) + 180) % 180) * 10) / 10 });
                return;
              }
              if (moving.current) {
                const p = toMm(e);
                moving.current.dx = p.x - moving.current.from.x;
                moving.current.dy = p.y - moving.current.from.y;
                draw();
                return;
              }
              if (liveShape.current) {
                const { a } = liveShape.current;
                let b = toMm(e);
                if (e.shiftKey) {
                  // Even: as wide as it's tall, towards the pointer.
                  const side = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
                  b = {
                    x: a.x + Math.sign(b.x - a.x || 1) * side,
                    y: a.y + Math.sign(b.y - a.y || 1) * side,
                  };
                }
                liveShape.current = { a, b };
                draw();
                return;
              }
              const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
              if (tool === 'erase') {
                for (const ev of events) eraseAt(toMm(ev));
                return;
              }
              if (!live.current) return;
              for (const ev of events) live.current.push(toMm(ev));
              draw();
            }}
            onPointerUp={(e) => {
              if (activePointer.current !== e.pointerId) return;
              activePointer.current = null;
              if (turning.current) {
                turning.current = false;
                return;
              }
              if (moving.current) {
                const { ids, dx, dy, pressed } = moving.current;
                moving.current = null;
                if (Math.hypot(dx, dy) < CLICK_SLOP) {
                  if (pressed !== null) select(strokes, [pressed]);
                  return draw();
                }
                const next = strokes.map((it, i) => (ids.includes(i) ? moveItem(it, dx, dy) : it));
                setStrokes(next);
                select(next, ids);
                return;
              }
              if (liveShape.current) {
                const { a, b } = liveShape.current;
                liveShape.current = null;
                placeShape(a, b);
                return;
              }
              const pts = live.current;
              live.current = null;
              if (pts && pts.length > 1) {
                // With the mirror on, the reflection too: joined to the stroke where they meet.
                const added = mirrorLine ? mirrorStroke(pts, mirrorLine) : [pts];
                // Each remembers its mirror line, so its noise can be mirrored too.
                // Joined to open strokes they meet, as close as shapes close (3 mm with that off).
                const gap = join ? settings.closeGap || MIRROR_SNAP : 0;
                setStrokes(
                  added.reduce(
                    (items, points) => addJoinedStroke(items, points, gap, mirrorLine ?? undefined),
                    useStore.getState().doodle.strokes,
                  ),
                );
              } else draw();
            }}
            onPointerCancel={() => {
              activePointer.current = null;
              turning.current = false;
              live.current = null;
              liveShape.current = null;
              moving.current = null;
              draw();
            }}
          />
        </div>
        <aside className={styles.side}>
          <Section title="Tool">
            <Segmented
              value={tool}
              options={[
                { value: 'draw', label: 'Draw' },
                { value: 'erase', label: 'Erase', title: 'Drag over strokes to remove them' },
                {
                  value: 'select',
                  label: 'Select',
                  title: 'Click closed shapes to combine them; ⇧-click for more',
                },
              ]}
              onChange={(t) => {
                setTool(t);
                setNote(null);
                if (t !== 'select') select(strokes, []);
              }}
            />
            <div className={styles.buttons}>
              <button onClick={undo} disabled={!past.length} title={keyText('Undo (⌘Z)')}>
                Undo
              </button>
              <button onClick={redo} disabled={!future.length} title={keyText('Redo (⇧⌘Z)')}>
                Redo
              </button>
              <button onClick={() => setStrokes([])} disabled={!strokes.length}>
                Clear
              </button>
            </div>
            <div className={styles.toggles}>
              <label
                className={styles.check}
                title="A stroke that starts or ends where an open stroke ends joins it, so an outline can be drawn in several strokes"
              >
                <input type="checkbox" checked={join} onChange={(e) => setJoin(e.target.checked)} />
                Join strokes that meet
              </label>
              <label
                className={styles.check}
                title="Everything you draw is mirrored in a line through the middle; drag its handles to turn it"
              >
                <input
                  type="checkbox"
                  checked={mirror.on}
                  onChange={(e) => setMirror({ on: e.target.checked })}
                />
                Mirror
              </label>
            </div>
            {mirror.on && (
              <>
                <Row label="Angle">
                  <NumberField
                    value={mirror.angle}
                    min={-360}
                    max={360}
                    step={15}
                    digits={1}
                    suffix="°"
                    title="90° is upright, 0° level. Or drag a handle on the line (⇧ for 15° steps)."
                    onChange={(angle) => setMirror({ angle: ((angle % 180) + 180) % 180 })}
                  />
                </Row>
                <p className={styles.hint}>
                  End a stroke on the line to join it to its reflection: both ends make a closed
                  shape.
                </p>
              </>
            )}
          </Section>
          <Section title="Shapes" help="doodle#combining-shapes">
            <div className={styles.shapePicker}>
              {SHAPES.map(({ kind, label }) => (
                <button
                  key={kind}
                  className={tool === 'shape' && shapeKind === kind ? styles.picked : undefined}
                  aria-pressed={tool === 'shape' && shapeKind === kind}
                  title={label}
                  aria-label={label}
                  onClick={() => {
                    setShapeKind(kind);
                    setTool('shape');
                    setNote(null);
                    select(strokes, []);
                  }}
                >
                  <ShapeIcon kind={kind} />
                </button>
              ))}
            </div>
            <p className={styles.hint}>{shapesHint}</p>
            <div className={styles.ops}>
              {OPS.map(({ op, label, title }) => (
                <button
                  key={op}
                  title={title}
                  disabled={selected.length < 2}
                  onClick={() => combine(op)}
                >
                  {label}
                </button>
              ))}
              <button
                title="Split a combined shape back into its pieces"
                disabled={!single || !isDoodleShape(single)}
                onClick={separate}
              >
                Separate
              </button>
            </div>
            {note && (
              <p className={styles.note} role="status">
                {note}
              </p>
            )}
          </Section>
          <Section title="Vectors" help="doodle#turning-strokes-into-vectors">
            <p className={styles.muted}>
              {selected.length
                ? `For the ${selected.length === 1 ? 'selected shape' : `${selected.length} selected shapes`} only.`
                : 'For everything. Select shapes to change only those.'}
            </p>
            <Row label="Style">
              <Segmented
                value={shown.style}
                options={[
                  { value: 'curves', label: 'Curves', title: 'Smooth Bézier curves' },
                  {
                    value: 'lines',
                    label: 'Straight lines',
                    title: 'Straight segments between points',
                  },
                ]}
                onChange={(style) => change({ style })}
              />
            </Row>
            <Row label="Smoothing">
              <input
                type="range"
                aria-label="Smoothing"
                min={0}
                max={100}
                value={shown.smoothing}
                onChange={(e) => change({ smoothing: Number(e.target.value) }, true)}
                onPointerUp={endGesture}
                onKeyUp={endGesture}
                onBlur={endGesture}
              />
              <span className={styles.muted}>{shown.smoothing}</span>
            </Row>
            <Row label="Noise">
              <input
                type="range"
                aria-label="Noise"
                title="Let the lines wander, like a shaky hand: how far they move, in mm. Outlines and their fills move together."
                min={0}
                max={MAX_DOODLE_NOISE}
                step={0.1}
                value={shown.noise}
                onChange={(e) => change({ noise: Number(e.target.value) }, true)}
                onPointerUp={endGesture}
                onKeyUp={endGesture}
                onBlur={endGesture}
              />
              <span className={styles.muted}>{shown.noise ? `${shown.noise} mm` : 'off'}</span>
            </Row>
            {shown.noise > 0 && (mirror.on || hasMirrored) && (
              <Row label="">
                <label
                  className={`${styles.check} ${styles.indent}`}
                  title="Mirrored strokes wobble as each other's reflections. Untick to let each side wobble its own way."
                >
                  <input
                    type="checkbox"
                    checked={shown.mirrorNoise}
                    onChange={(e) => change({ mirrorNoise: e.target.checked })}
                  />
                  Mirror the noise
                </label>
              </Row>
            )}
            <Row label="">
              <label className={styles.check} title="Don't round off sharp turns">
                <input
                  type="checkbox"
                  checked={shown.keepCorners}
                  onChange={(e) => change({ keepCorners: e.target.checked })}
                />
                Keep sharp corners
              </label>
            </Row>
            <Row label="">
              <label
                className={styles.check}
                title="Join the ends of a stroke that finishes near where it started"
              >
                <input
                  type="checkbox"
                  checked={shown.closeGap > 0}
                  onChange={(e) => change({ closeGap: e.target.checked ? 3 : 0 })}
                />
                Close shapes when the ends meet
              </label>
            </Row>
            <Row label="">
              <label
                className={styles.check}
                title="Closed shapes become filled, so they can be hatched"
              >
                <input
                  type="checkbox"
                  checked={shown.fillClosed}
                  disabled={shown.closeGap === 0}
                  onChange={(e) => change({ fillClosed: e.target.checked })}
                />
                Fill closed shapes
              </label>
            </Row>
            <Row label="">
              <label
                className={`${styles.check} ${styles.indent}`}
                title="Also draw the outline around each filled shape. Off: only the fill is plotted. You can change it later with Draw outlines of filled shapes in the Fill tab."
              >
                <input
                  type="checkbox"
                  checked={shown.keepOutlines}
                  disabled={shown.closeGap === 0 || !shown.fillClosed}
                  onChange={(e) => change({ keepOutlines: e.target.checked })}
                />
                Keep outlines
              </label>
            </Row>
            <Row label="">
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={showRaw}
                  onChange={(e) => setShowRaw(e.target.checked)}
                />
                Show what I drew
              </label>
            </Row>
            {others.length > 0 && (
              <Row label="">
                <label
                  className={styles.check}
                  title="Show your other doodle layers faintly, to draw this one to fit them"
                >
                  <input
                    type="checkbox"
                    checked={showOthers}
                    onChange={(e) => setShowOthers(e.target.checked)}
                  />
                  Show other doodles
                </label>
              </Row>
            )}
          </Section>
          <Section title="Artboard">
            <Row label="Width">
              <NumberField
                value={size.width}
                min={10}
                max={1000}
                step={5}
                suffix="mm"
                onChange={(width) => setDoodle({ size: { ...size, width } })}
              />
            </Row>
            <Row label="Height">
              <NumberField
                value={size.height}
                min={10}
                max={1000}
                step={5}
                suffix="mm"
                onChange={(height) => setDoodle({ size: { ...size, height } })}
              />
            </Row>
          </Section>
        </aside>
      </div>
    </div>
  );
}

function polyline(ctx: CanvasRenderingContext2D, pts: Vec2[]) {
  if (!pts.length) return;
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
}

/** Where the artboard sits on a canvas of w × h px: scale (px per mm) and offset. */
function artboardView(w: number, h: number, size: { width: number; height: number }) {
  const pad = 24;
  const scale = Math.max(1e-6, Math.min((w - 2 * pad) / size.width, (h - 2 * pad) / size.height));
  return { scale, x: (w - size.width * scale) / 2, y: (h - size.height * scale) / 2 };
}

/** Adds a processed path (or a combined shape's rings) to the current canvas path. */
function tracePath(ctx: CanvasRenderingContext2D, p: DoodlePath) {
  if (p.kind === 'shape') {
    for (const r of p.rings) {
      polyline(ctx, r);
      ctx.closePath();
    }
    return;
  }
  if (p.kind === 'lines') polyline(ctx, p.points);
  else {
    const h = p.curves[0]![0];
    ctx.moveTo(h.x, h.y);
    for (const [, a, b, e] of p.curves) ctx.bezierCurveTo(a.x, a.y, b.x, b.y, e.x, e.y);
  }
  if (p.closed) ctx.closePath();
}
