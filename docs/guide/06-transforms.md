# Transforms: Tile, Tessellate, Symmetry, Kaleidoscope, Spiral repeat and Fractal

Transforms repeat or rearrange the artwork before it goes on the page. Add them in the left
panel under **Transforms** with **Add transform…**. Each one has a checkbox to turn it off, arrows
to change the order (they run top to bottom) and **✕** to remove it.

Transforms work on the whole artwork, before the page setup: **Fit** on the Page tab then scales
the result onto the paper, and **Fill** crops it to the margins (to cover the page edge to edge).
Fills are added after, so hatching lines up across copies.

Text added in the app is left alone, unless its **Repeat with the transforms** is ticked: then
it gets the same transforms on its own, around itself, at its size on the paper (see
[Text](08-text.md#filled-letters-and-repeated-text)).

## Tile

Repeats the artwork on a grid.

- **Columns**, **Rows**: how many copies.
- **Gap X / Y**: space between copies, in the artwork's own size. Negative values overlap them.
- **Row shift**: shifts every other row by a share of a tile's width. 50% gives a brick pattern.
- **Column shift**: the same for columns (a half-drop pattern).
- **Mirror**: flip every other column, every other row, or both (a checkerboard).
- **Tile rotation**, **Rotation step**: turn every tile, and add an extra turn per tile.
- **Grid angle**: turn the whole grid.
- **Rotation jitter**, **Size jitter**: random variation per tile.
- **Leave out**: leaves this share of the tiles out at random, for a scattered, hand-placed look.
  The tiles that stay don't move or change.
- **Seed** picks a different random pattern; the same seed always gives the same result. Each
  tile's chance of being left out belongs to its place in the grid, so adding rows or columns
  keeps the gaps you already have.

## Symmetry

Turns and mirrors copies of the artwork around its center, for rosettes and mandala-like
patterns.

- **Copies**: copies turned evenly around the center (6 = every 60°).
- **Mirror**: also add mirrored copies: left–right, top–bottom, or both.
- **Start angle**: turns the whole pattern.

It stacks with the others: for example Symmetry first, then Tile to repeat the rosette on a grid.

## Kaleidoscope

Cuts a wedge out of the artwork and repeats it around a center, mirroring every other wedge so
the edges meet like in a real kaleidoscope.

- **Wedges**: how many wedges make the circle. With mirroring, an odd number goes up by one so
  every seam matches.
- **Mirror every other wedge**: off just turns the copies.
- **Source**: **Cut a wedge** takes a slice of the artwork. **Squeeze it all in** bends the whole
  artwork into each wedge instead (its top along the rim, its bottom at the center), so nothing
  is lost but shapes get distorted.
- **Zoom**: take a smaller (or bigger) part of the artwork.
- **Center X / Y**: where the center sits on the artwork, from its middle.
- **Wedge angle**: turn the wedge over the artwork to take a different slice.

**Adjust in preview** lets you do this by hand: the wedge is outlined in the preview with the
artwork shown faintly in blue where it sits, dragging moves the artwork under the wedge, and
scrolling (or pinching) zooms it. With **Squeeze it all in**, the outline is the rectangle that
gets bent into each wedge. The pattern updates as you go. Press Esc or **Done** to go back to
moving the view. Each drag is one step to undo. It works when
Kaleidoscope is the last transform in the list (anything after it would move the wedge).

Lines that run exactly along a seam are drawn by both neighboring wedges; **Remove lines
drawn twice** (under Optimize, on by default) draws them once.

## Spiral repeat

Places copies of the artwork along a spiral.

- **Copies**, **Turns**: how many copies, and how many times the spiral goes round.
- **Inner radius**, **Outer radius**: where the first and last copies sit, measured from the
  center in the artwork's own size.
- **Last copy size**: copies grow (over 100%) or shrink (under 100%) evenly along the spiral.
- **Turn with the spiral**: rotate each copy to face along the spiral.

## Fractal

Copies the artwork into smaller copies of itself, then copies those again, level after level.
Triangles of triangles, branching trees and spirals all come from a few copies repeated.

- **Start from**: ready-made settings (Triangle, Branches, Spiral, Pinwheel). They replace
  the settings below, which you can then change.
- **Copies per level** (1 to 4), and for each copy its **size**, **turn** and **X / Y** position
  (from the middle, as a share of the artwork's longer side; negative Y is up).
- **Levels**: how many times the copying repeats. Copies multiply fast: 3 copies over 8 levels
  is 6,561 of them.
- **Smallest copy**: copies smaller than this share of the artwork are left out and their branch
  stops, which keeps tiny detail the pen can't draw out of the plot.
- **Keep every level**: on draws every level (trees, spirals); off draws only the last one, like
  a Sierpinski triangle.

Very deep settings stop at 100,000 copies with a message; use fewer levels or a bigger smallest
copy.

## Tessellate

Repeats the artwork with turns and mirrors, so copies fit together with no gaps or overlaps. The
artwork goes into one small piece of a repeating cell, and the pattern's symmetry copies it.

**Pattern** offers all 17 ways a design can repeat across a flat surface (the "wallpaper
patterns"), plus a honeycomb and alternating triangles:

- **Hexagon**: honeycomb, sixth turns (p6), kaleidoscope (p6m).
- **Triangle**: alternating triangles, third turns (p3), kaleidoscope (p3m1), pinwheel mirrors
  (p31m).
- **Square**: quarter turns (p4), kaleidoscope (p4m), pinwheel (p4g).
- **Rectangular**: plain grid (p1), half turns (p2), mirrors (pm), glide mirrors (pg), offset
  mirrors (cm), two-way mirrors (pmm), mirrors and half turns (pmg), two-way glides (pgg),
  diamond mirrors (cmm).

Settings:

- **Columns**, **Rows**, **Cell size**: the size of the pattern in repeating cells. Cell size
  only matters with **Original** size on the Page tab.
- **Cell height**: makes the cells taller or wider (rectangular patterns only).
- **Artwork size**, **Artwork turn**, **Artwork X / Y**: place the artwork within its piece.
  The kaleidoscopes have small pieces; make the artwork bigger to fill them.
- **Clip to its piece**: cuts the artwork to its piece so copies meet cleanly. Turn it off to let
  bigger artwork overlap its neighbors for a woven look.
- **Trim to a rectangle**: cuts the pattern to a clean rectangle. Off keeps whole pieces with a
  ragged edge.
- **Rotation jitter**, **Size jitter**: turn and resize each copy at random, about its own
  middle. With **Clip to its piece** on, the clipping happens first, so smaller copies leave
  gaps around them and bigger ones reach into their neighbours.
- **Leave out**: leaves this share of the copies out at random.
- **Seed** picks a different random pattern. As with Tile, each copy keeps its random numbers
  when the rows or columns change.

Tip: lopsided artwork shows the turns and mirrors best. A perfectly symmetric shape looks the
same however it's turned.
