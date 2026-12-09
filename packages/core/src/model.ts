import type { Vec2 } from './geometry/vec2';

/**
 * Core data model. All coordinates are in millimeters, origin top left, y pointing down.
 */

export type Polyline = { points: Vec2[]; closed: boolean };

/** A closed area that can be hatched. `outer` holds every ring (outer boundaries and holes). */
export type FillRegion = {
  outer: Vec2[][];
  fillRule: 'nonzero' | 'evenodd';
  /** Source fill color, normalized to `#rrggbb` when possible. Used for density from color. */
  color?: string;
  /**
   * Paper-colored (white) fill: never drawn, but hides shapes under it when the layer's
   * `hideCovered` is on.
   */
  knockout?: boolean;
};

export type FillType =
  | 'none'
  | 'lines'
  | 'crosshatch'
  | 'waves'
  | 'noise'
  | 'flow'
  | 'triangles'
  | 'hexagons'
  | 'concentric'
  | 'spiral'
  | 'ripples'
  | 'dots'
  | 'stipple'
  | 'motifs';

export type FillSettings = {
  type: FillType;
  /** mm between lines ("line density"). */
  spacing: number;
  /** Degrees. */
  angle: number;
  /** Second pass angle for crosshatch. Defaults to angle + 90. */
  crossAngle?: number;
  /** mm pulled in from the outline so fills don't overrun the stroke. */
  inset: number;
  /** Join adjacent hatch lines (or concentric rings) without lifting the pen when safe. */
  connect: boolean;
  /** Lines and crosshatch with connect: round the turns from one line into the next. */
  roundTurns?: boolean;
  /** Dots: random offset as a fraction of spacing, 0..1. */
  jitter?: number;
  /** Darker source colors get tighter spacing (spacing ÷ darkness). */
  densityFromColor?: boolean;
  /** Spiral and ripples: their center, in mm from the shape's center (or the layer's, when shared). */
  centerX?: number;
  centerY?: number;
  /** Spiral and ripples: one center for all the layer's shapes (the center of them all). */
  sharedCenter?: boolean;
  /** Waves and noise: mm, the most a line moves sideways (see WAVY_DEFAULTS). */
  amplitude?: number;
  /** Waves: mm per wave. */
  wavelength?: number;
  /** Waves: degrees the wave shifts from one line to the next. */
  phase?: number;
  /** Waves: smooth (sine), zigzag (triangle) or square. */
  waveShape?: 'sine' | 'triangle' | 'square';
  /** Noise and flow: mm, the size of the bumps. */
  noiseScale?: number;
  /** Noise, flow, stipple and motif rows: picks the pattern; the same seed always gives the same result. */
  seed?: number;
  /** Waves and noise: allow amplitudes that make neighboring lines cross. */
  allowCross?: boolean;
  /** Flow: mm each line runs at most; 0 = as long as it can. */
  strokeLength?: number;
  /** Dots and stipple: draw each dot as a short line this long (mm); 0 = dots. */
  dashLength?: number;
  /** Dots and stipple: which way the dashes point, degrees; defaults to `angle`. */
  dashAngle?: number;
  /** Motif rows (see MOTIF_DEFAULTS): the repeated shape. */
  motif?: 'arc' | 'sCurve' | 'chevron' | 'circle';
  /** Motif rows: which way the motifs open (an S-curve: left / right upright, up / down lying). */
  motifFacing?: 'left' | 'right' | 'up' | 'down';
  /** Motif rows: degrees of arc (360 = full circles), or a chevron's opening. */
  motifSweep?: number;
  /** Motif rows: % of the motif's size between neighbouring motifs. */
  motifStep?: number;
  /** Motif rows: how many motif sizes the rows choose from. */
  sizeLevels?: number;
  /** Motif rows: the smallest motif size, % of the spacing. */
  sizeMin?: number;
  /** Motif rows: the most a row moves sideways, % of its step. */
  rowShift?: number;
  /** Motif rows: % chance that a motif is drawn as an accent. */
  accents?: number;
  /** Motif rows: what an accent is (a full circle by default). */
  accentKind?: 'circle' | 'dot' | 'big' | 'gap' | 'mix';
  /** Motif rows: clip motifs at the outline instead of drawing only whole ones. */
  cutMotifs?: boolean;
  /** Motif rows: % of each row's width that noise may pull its ends in by (0 = off). */
  raggedEdges?: number;
};

/**
 * Plot the layer several times, each pass shifted / turned / scaled slightly from the last,
 * usually with different pen colors.
 */
export type PassSettings = {
  /** Number of passes; 1 = off. */
  count: number;
  /** mm between neighboring passes. */
  offsetX: number;
  offsetY: number;
  /** Degrees between neighboring passes. */
  rotate: number;
  /** % size change between neighboring passes. */
  scale: number;
  /** Pen color per pass, cycled. */
  colors: string[];
};

export type LayerSettings = {
  /** % of max. */
  speedPenDown: number;
  speedPenUp: number;
  /** 0..100 */
  penPosUp: number;
  penPosDown: number;
  fill: FillSettings | null;
  drawOutline: boolean;
  /** Later shapes in the layer hide the parts of earlier ones they cover, like in the SVG. */
  hideCovered: boolean;
  /**
   * The path optimiser keeps each open line's drawing direction (it may still reorder lines).
   * For a parallel pen, so every stroke starts at the same end. Off by default.
   */
  keepDirection?: boolean;
  /** Repeat the layer with slight shifts. Null or count 1 = off. */
  passes?: PassSettings | null;
  /** Moved and resized on the page (in the preview's Arrange mode). Null = where it falls. */
  placement?: LayerPlacement | null;
};

/**
 * Where a layer sits relative to where the page setup put it: scaled by (sx, sy) and turned by
 * `rot` degrees (clockwise on the paper) around the center of its bounds, then moved by (dx, dy)
 * mm on the paper.
 */
export type LayerPlacement = { dx: number; dy: number; sx: number; sy: number; rot?: number };

export type Layer = {
  id: string;
  name: string;
  /** Display color, also used for pen mapping. */
  color: string;
  visible: boolean;
  /** Include in plot. */
  plot: boolean;
  /** Which physical pen. Single pen for now, kept for multi-pen later. */
  penId: string;
  /** Outlines from the source. */
  strokes: Polyline[];
  /** Closed shapes that can be hatched. */
  fills: FillRegion[];
  settings: LayerSettings;
  /** Set on layers made by the passes step: which layer and pass they came from. */
  passOf?: { layerId: string; index: number; count: number };
  /**
   * LATER-6: a text layer, typed in the app. Its strokes are already on the paper (mm): the
   * page fit and transforms leave it alone, and it doesn't count toward the artwork's size.
   */
  text?: TextItem;
  /** A doodle's layer: the id of its `DoodleLayerItem`, so it can be edited again. */
  doodle?: string;
  /** A maze's layer: the id of its `MazeLayerItem`, and whether it's the walls or the solution. */
  maze?: { id: string; part: 'walls' | 'solution' };
  /** A duplicate of a layer from the file: the id of that layer. */
  copyOf?: string;
};

/** A block of single-stroke text on the paper. */
export type TextItem = {
  id: string;
  text: string;
  /**
   * A style: a Hershey one ('sans', 'sansBold', 'serif', 'serifItalic', 'script', 'gothic') or
   * one drawn for a parallel pen ('blackletter', 'blackletterOrnate', 'penGothic').
   */
  font: string;
  /** Height of capital letters, mm. */
  size: number;
  /** Parallel-pen fonts: the size follows the nib (capitals 7 or 6 nib widths tall). */
  matchNib?: boolean;
  /** Multiple of the normal line height. */
  lineSpacing: number;
  /** Extra mm between letters. */
  letterSpacing: number;
  align: 'left' | 'center' | 'right';
  /** Outline fonts: the band's width, % of the capital height (6 by default). */
  outlineWeight?: number;
  /** How far smooth noise moves the letters about, % of the capital height (0). */
  outlineNoise?: number;
  /**
   * Outline fonts: a bar this thick (% of the capital height, 0 by default) under the line of
   * text, the thread along the baseline grown downwards.
   */
  threadWeight?: number;
  /**
   * Fill letters: the letters become closed shapes the layer's fill fills (any font; all but
   * Thread outline thickened by `outlineWeight`, 15 % by default).
   */
  shapes?: boolean;
  /** Repeat with the transforms: the transform steps also apply to this text (in mm). */
  useTransforms?: boolean;
  /** Where the text block's top-left corner sits on the paper, mm. */
  x: number;
  y: number;
};

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export type PlotDocument = {
  /** Size of the source artwork in mm (from width/height or viewBox). */
  width: number;
  height: number;
  layers: Layer[];
  /** Non-fatal problems found while importing or processing, shown to the user. */
  warnings: string[];
  /** Info about where the document came from, used by the UI (e.g. to offer layer options). */
  source?: {
    importer: string;
    /** True if the file defined its own layers (e.g. Inkscape layers). */
    hasLayers: boolean;
    /** 'illustrator', 'inkscape', 'figma', 'affinity', ... when detected. */
    generator?: string;
  };
  /**
   * The area the page fit places, when it should differ from the drawn bounds. Set by a
   * transform whose output must not jump around while it's adjusted (the kaleidoscope's circle).
   * Only the last transform's frame counts: transforms get their input without one.
   */
  frame?: Bounds;
};

export const DEFAULT_PEN_ID = 'default';

export const defaultLayerSettings = (): LayerSettings => ({
  speedPenDown: 25,
  speedPenUp: 75,
  penPosUp: 60,
  penPosDown: 30,
  fill: null,
  drawOutline: false,
  hideCovered: true,
});

export function createLayer(id: string, name: string, color = '#000000'): Layer {
  return {
    id,
    name,
    color,
    visible: true,
    plot: true,
    penId: DEFAULT_PEN_ID,
    strokes: [],
    fills: [],
    settings: defaultLayerSettings(),
  };
}
