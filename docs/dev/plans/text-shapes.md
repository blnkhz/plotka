# Text as shapes

Fill a text block's letters with any fill type, and let the transforms work on text. Asked
for on 2026-12-04 (see the backlog).

## Fill letters

- `TextItem.shapes` ("Fill letters", off by default). With it the text layer's lines become
  closed shapes (`Layer.fills`), one fill region per connected part with its holes (an o is a
  ring with a hole), and no plain strokes.
- The shapes: Thread outline's outline as it draws it (loops opened, so its counters run out to
  the edge); every other font is thickened into a band along its lines first, `outlineWeight` %
  of the capital height wide (15 % by default for these fonts, 6 % for Thread outline), wobbled
  by `outlineNoise` like Thread outline. The band keeps its loops: a counter is a hole.
- The layer then works like any filled artwork layer: Fill type, spacing and the rest, Draw
  outlines (on by default for text shapes, so the letters keep their edge), Hide covered, Speed,
  Passes. Settings live in the layer's overrides under `text-<id>`, as text layers' speed and
  position already do.
- Turning Fill letters on gives the layer the user's default fill if it has none.
- Everything stays live: editing the words, font, size or weight rebuilds the shapes.

## Transforms

- `TextItem.useTransforms` ("Repeat with the transforms", off by default). Text layers are
  already on the paper in mm while the artwork is in its own units until the page fit, so text
  can't simply join the artwork's transforms. Text that opts in runs through the same transform
  steps as its own group, in mm, around its own bounds (Tile's cell is the text's bounds,
  Symmetry mirrors about it), and stays where it is on the paper.
- All text blocks that opt in are transformed together, as one drawing.
- The transform guide (dragging in the preview) stays the artwork's; with no artwork it's the
  text group's.

## Later

- A one-way "Convert to shapes" that turns a text block into an ordinary artwork layer.
