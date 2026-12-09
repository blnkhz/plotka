# Doodle

Draw something by hand and turn it into clean vectors. Click **Add doodle…** at the top of the
left panel. Each doodle is a layer of its own.

## Drawing

- **Draw**: drag on the white artboard. A mouse, trackpad or drawing tablet all work.
- **Erase**: drag over strokes and shapes to remove them.
- **Select**: click closed shapes to move or combine them (see below). Drag to move what's
  selected; Delete removes it.
- **Undo** / **Redo** (⌘Z / ⇧⌘Z) and **Clear**. Every change can be undone: strokes, erasing,
  clearing and combining.
- **Artboard**: the size of the drawing area in mm.
- **Join strokes that meet** (on by default): a stroke that starts or ends within 3 mm of an
  open stroke's end joins it, so you can draw an outline in several strokes. When the last one
  meets the start, the outline closes and can be filled. Placed shapes, combined shapes and
  closed strokes don't join. To join two loose ends you drew earlier, draw a short stroke
  between them, and **Undo** splits the last stroke off again. Untick it for lines that should
  touch without joining, like spokes drawn from one point.

## Mirror

Tick **Mirror** under the tools to draw symmetrically. A dashed line appears through the middle
of the artboard, and everything you draw is mirrored in it as you draw. To turn the line, drag
either of its round handles (hold ⇧ for 15° steps) or type an **Angle**: 90° is upright, 0° is
level.

- A stroke that ends on the line joins its reflection there, and the two become one line.
- A stroke that starts and ends on the line becomes a closed shape with its reflection. Draw
  half a heart against the line and you get a whole heart to fill or combine. An end within
  about 3 mm of the line counts as on it.
- With **Join strokes that meet** on, a stroke and its reflection also join the strokes they
  meet, so a symmetric outline can take several strokes too.
- **Noise** is mirrored as well: the two halves wobble as each other's reflections and stay
  joined on the line. Once you've drawn something with the mirror on, a **Mirror the noise**
  checkbox appears under **Noise**; untick it to let each side wobble its own way. Like the other
  **Vectors** settings, it can apply to the selected shapes only.
- Placed shapes are mirrored, and both copies are selected, ready to merge. A shape sitting
  evenly across the line isn't doubled.

When you finish a stroke, its reflection becomes a stroke of its own. Turning the line or
switching **Mirror** off changes only what you draw next, and each half can be erased or moved
by itself. A stroke that crosses the line overlaps its reflection but stays a separate line:
only ends that touch the line are joined.

## Basic shapes

Under **Shapes**, pick an icon (**Rectangle**, **Ellipse**, **Triangle**, **Hexagon** or
**Star**), then drag on the artboard to place it (hold ⇧ to keep it even), or click for a 30 mm
one. The new shape is selected, so you can drag it where you want it or ⇧-click another shape to
combine them.

Placed shapes stay exact: **Style**, **Smoothing** and **Keep sharp corners** only change what
you drew by hand. **Noise** roughens them too.

## Combining shapes

Closed shapes that overlap can be combined, like the shape tools in drawing apps. Pick
**Select**, click a shape, and ⇧-click the others (click empty paper to start over). Then:

- **Merge**: joins them into one shape.
- **Cut out**: cuts the shapes you drew later out of the one you drew first. Cutting a small
  shape out of the middle of a big one leaves a hole, and fills leave the hole empty.
- **Keep overlap**: keeps only the part where they all overlap.
- **Remove overlap**: keeps everything except where they overlap.
- **Separate**: splits a combined shape back into its pieces.

Only closed shapes can be combined: a stroke is closed when it ends near where it started (with
**Close shapes when the ends meet** on). A combined shape can be combined again, and it still
follows **Style**, **Smoothing** and **Keep sharp corners**. The eraser removes a combined shape
as a whole.

## Turning strokes into vectors

Your strokes are kept as drawn, so you can change these at any time. Each stroke and shape
keeps its own settings: with shapes selected (**Select**, then click them), these change only
those; with nothing selected, they change everything, and new strokes and shapes get them too.
The line at the top of the section says which. Open strokes can't be selected, so they always
follow the settings for the whole doodle.

- **Style**: **Curves** fits smooth curves through your strokes; **Straight lines** turns them
  into straight segments with as few corners as possible.
- **Smoothing**: from 0 (as drawn) to 100 (very smooth). Higher values remove more of the hand
  wobble and give fewer curves or corners.
- **Noise**: lets lines wander, like a shaky hand or rough paper, by up to this many mm (off
  by default). It works after smoothing, so a perfect rectangle can come out hand-drawn, and
  fills follow their outlines. Shapes with the same noise that meet still meet, because the
  whole doodle shares one noise pattern, and the same drawing always wobbles the same way;
  moving a shape gives it a different wobble. With noise, curves are drawn as fine straight
  segments.
- **Keep sharp corners**: corners you drew stay sharp instead of being rounded off.
- **Close shapes when the ends meet**: a stroke that ends near where it started becomes a
  closed shape.
- **Fill closed shapes**: closed shapes become filled. When you use the drawing they're hatched
  with lines (change the fill in the Fill tab).
- **Keep outlines**: also draws the line around each filled shape. Untick it to plot only the
  fill. Open strokes always keep their line. Once the doodle is in, this is the layer's **Draw
  outlines of filled shapes** in the Fill tab, so you can still change it there.

A combined shape takes the bottom shape's settings, and its settings go for all of it; Separate
gives them to each piece, so nothing changes. One drag of a slider is one **Undo**.

- **Show what I drew**: shows your original strokes faintly under the result.

The header shows how many strokes became how many curves or lines.

## Using the drawing

- **Use drawing** adds it to the **Layers** panel as "Doodle 1", beside any artwork that's open.
  Fills, passes, transforms and the page setup all work on it, like on a layer from a file.
- **Save SVG…** saves it as an SVG file to use elsewhere.
- **Cancel** closes the pad. A new drawing stays there for the next time you open it.

Doodles are saved in projects. Opening another drawing or SVG as a new project starts without
them.

## More than one doodle

Click **+ Add layer** in the **Layers** panel for an empty layer, then **Add doodle…** to draw on
it. Each doodle's layer can have its own fill, passes, color and pen speed, can be moved with
**Arrange**, and can be hidden or left out of the plot.

**Add doodle…** with a layer from a file or a text layer selected makes a new layer for the
doodle.

All artboards share their top-left corner, so doodles line up the way you draw them. Your other
doodles show faintly on the artboard to draw against (untick **Show other doodles** to hide them).

## Editing a doodle

Select a doodle's layer and click **Edit doodle…** to reopen its strokes and settings. **Update
layer** changes it and keeps its fill and other layer settings; **Cancel** leaves it as it was
(on an empty layer too, so it drops what you drew). **✕** deletes the layer, and Undo (⌘Z)
brings it back.
