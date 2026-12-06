# Fills

A pen can't paint an area, so filled shapes are filled with lines or dots. Select a layer in the
left panel, open the **Fill** tab and pick a **Type**. Layers with only filled shapes start with
**Lines**; choose **None** to leave fills undrawn. Each layer has its own fill; **Use these
settings on all layers** copies them (and the layer's speeds) to the others.

## Fill types

- **Lines**: parallel lines (hatching).
- **Crosshatch**: two sets of lines. **Second angle** defaults to the first + 90°.
- **Triangles**: three sets of lines 60° apart, making a grid of triangles.
- **Hexagons**: a honeycomb. **Cell size** is the width of one cell.
- **Waves**: parallel lines bent into waves. **Shape** is smooth, zigzag or square.
  **Wavelength** is the length of one wave, **Amplitude** how far the lines swing, and **Phase
  shift** moves each line's wave a little from the one before, for interference and moiré
  patterns (0 keeps them in step).
- **Noise**: lines bent by smooth random bumps, for an organic, hand-drawn or topographic look.
  **Bump size** sets how big the bumps are, **Amplitude** how far the lines move, and **Seed**
  picks the pattern (the same seed always gives the same lines).

  For both, the amplitude is held back so neighboring lines never cross (or, for square waves,
  never run over each other's steps); the Fill tab says when that happens. Tick **Let lines
  cross** to allow it.

- **Flow**: lines that follow smooth random currents, kept **Line spacing** apart, like hair,
  wood grain or wind. **Bump size** sets how big the bends are and **Seed** picks the pattern.
  **Stroke length** limits how long each line runs: 0 for long flowing lines, a few mm for short
  strokes, like grass or fur.

- **Concentric**: rings following the outline inward, like contour lines.
- **Spiral**: a spiral from the shape's center outward, cut to the shape. Best on round shapes.
- **Ripples**: circles around the shape's center, like drops in water. Like the spiral, the
  center can be moved (see **Center X / Y** below).
- **Dots**: a grid of pen taps. **Jitter** moves each dot randomly by up to that share of the
  spacing, for a stipple look. Dots are slow to plot: each one is a pen lift.
- **Stipple**: dots scattered at random, but never closer than the dot spacing, so they look
  placed by hand with no clumps or gaps. **Seed** picks the pattern. With **Spacing from fill
  color**, darker shapes get more dots: stippling by tone.

  For dots and stipple, **Dash length** draws each dot as a short line that long instead
  (0 keeps them dots), pointing along **Dash angle**. Dashes give a sketchy, hatched texture.
  Each dash is still a pen lift, so they take a little longer to plot than dots.

- **Motif rows**: rows of one repeated motif, stacked from the top of the shape down. Drawn with
  a parallel pen, arcs become crescents, for op-art rows of nested crescents.
  - **Motif**: an **Arc**, an **S-curve** (two half circles bulging opposite ways), a
    **Chevron** or a **Circle**.
  - **Motif size**: the size (diameter) of the biggest motif. Each row is as tall as its motif.
  - **Opens**: which way an arc's or chevron's open side faces. An S-curve stands **Upright** or
    lies **On its side** instead.
  - **Arc** (arcs): how much of a circle each one is: 180° is a half circle, 360° a full circle.
    **Spread** (chevrons): how far round a circle the arms reach. 180° makes a right angle;
    more closes the chevron up, less flattens it.
  - **Step**: how far apart neighbouring motifs are, as a share of their size. Under 100% they
    nest inside each other.
  - **Sizes**: how many motif sizes the rows choose from, down to **Smallest** (a share of the
    motif size). Neighbouring rows tend to share a size, so sizes come in bands. 1 makes every
    row the same.
  - **Row shift**: moves each row sideways at random, so the motifs don't line up in columns.
  - **Accents**: the chance that a motif is drawn as an accent instead, and **Accent** what
    that is: a **Full circle**, a **Dot** (a circle 40% the size, which a wide nib fills in solid),
    a **Big motif** (twice the size, spilling over the rows around it), a **Gap** (left out),
    or **A mix** of all four. A big motif is only drawn where all of it fits in the shape,
    unless motifs are cut at the outline.
  - **Ragged ends** pulls each row's ends in by an amount that varies smoothly from row to
    row, so even a plain rectangle gets a stepped silhouette. At 100% an end can move in by
    almost half the row. 0% (the default) runs every row to the outline. With **Cut motifs at
    the outline**, rows whose end isn't pulled in still run right to the edge.
  - **Seed** picks the sizes, shifts, accents and ragged ends. The same seed always gives the
    same rows.
  - Only motifs that fit whole are drawn, so each row ends on a whole arc and the outline comes
    out stepped. Tick **Cut motifs at the outline** to fill right up to the edge instead.

  Each arc is made to be drawn from its upper tip down, but the path optimizer may start some
  from the other end to save travel. To draw them all the same way (so a parallel pen's ink
  pools at the same end), click **Start every motif at the same end**, which ticks the layer's
  **Keep each line's direction** under **Speed**. To see the crescents, preview with the parallel
  pen: hold the nib at 0° for arcs opening left or right, 90° for up or down. The Fill tab has
  a button that sets this. Crescents read best with a motif size about 4 to 6 times the nib
  width (15 to 20 mm for a 3.8 mm nib).

Hexagons, triangles, stipple and motif rows look best sparser than line hatching, so switching
to them raises the spacing to a starting value (4, 3, 1 and 8 mm) if it's smaller.

## Settings

- **Spacing** (or Ring / Turn / Dot spacing): the distance between lines, rings, turns or dots.
  The number next to it is how many per centimeter. Pick it from your pen: about 1.5–2 times the
  tip width gives an even tone.
- **Angle**: the direction of the lines (the start direction for spirals, the grid angle for
  dots).
- **Center X / Y** (spirals and ripples): moves the center, in mm from the shape's center
  (right and down are positive). The center can even sit outside the shape: the spiral still
  covers all of it, cut to the shape. **Reset** puts it back in the middle. **Place in preview**
  shows the centers as crosshairs; drag to move them, and press Esc or **Done** when finished.
- **Same center for all shapes** (spirals and ripples): every shape in the layer shares one
  center, the center of them all together, so the pattern runs on from shape to shape.
- **Inset**: pulls the fill in from the outline, so it doesn't overrun a drawn outline.
- **Spacing from fill color**: darker shapes get tighter spacing, lighter ones wider (up to 10×).
  Very light shapes are left empty. Grayscale art comes out as tones.
- **Keep pen down between lines**: joins neighboring lines end to end (a zigzag), or rings,
  without lifting the pen, where the join stays inside the shape. It plots faster, with fewer
  pen lifts. Turn it off for separate strokes, with the pen lifted after each line.
- **Round the turns** (lines and crosshatch, with the pen kept down): turns from one line into
  the next with a curve instead of two sharp corners. The plotter doesn't have to slow down for
  the corners, and the ends of the fill look softer. Each turn is about one line spacing across
  and stays where the sharp turn was, so it never leaves the shape.
- **Draw outlines of filled shapes**: also draws each shape's outline. When every filled shape
  in a layer has an outline in the file (or a doodle kept its outlines), those outlines are this
  setting, already on, so unticking it removes them. If only some shapes had outlines, they're
  kept as ordinary lines, as in the file.
- **Hide parts covered by shapes on top**: where shapes overlap, only the top one is filled and
  outlined, as in the file. Turn it off to fill every shape completely.

Lines from neighboring shapes line up, because all fills share one grid.

## Your default fill

When the app fills shapes for you (a file with only filled shapes, **Fill them**, a doodle with
filled shapes, or switching a layer from None to a fill type), it uses your default fill. Set a
layer up the way you like (say, crosshatch at 0.4 mm) and click **Save as my default fill**
under **Defaults**. It's remembered between sessions. **Use these settings on all layers** copies
the current layer's fill, outline, covering and speed settings to every other layer.
