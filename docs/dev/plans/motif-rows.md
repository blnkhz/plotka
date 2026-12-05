# Motif rows fill

Rows of one repeated motif (an arc, by default), stacked to fill a shape. Drawn with a parallel
pen held flat, each arc becomes a crescent: the look of op-art pieces made of rows of
overlapping crescents, with a stepped outline and the odd accent.

## First version

- `fills/motifs.ts`, fill type `'motifs'` ("Motif rows"). Settings are optional `FillSettings`
  fields with `MOTIF_DEFAULTS`, read back from projects like the waves ones.
- **Rows:** stacked from the top of the (inset) area down. `spacing` is the largest motif's size
  (its diameter); each row is as tall as its motif, so rows of different sizes still stack edge
  to edge. Rows run horizontally: the fill ignores the angle (the motif's facing turns it).
- **Motif:** an arc of `motifSweep` degrees (180 default; 360 = full circles), opening
  left / right / up / down (`motifFacing`). Sampled to a 0.02 mm chord error, as the spiral is.
  Each arc starts at its upper tip (the left one when both are level): a downstroke.
- **Step:** `motifStep` % of the row's motif size between neighbouring motifs (40 % default, so
  arcs nest inside each other like the reference).
- **Sizes cluster:** each row's size comes from 1D Perlin noise along the rows (same `seed`),
  rounded to `sizeLevels` sizes (3 default) from `sizeMin` % up to 100 % of `spacing`.
  Neighbouring rows tend to share a size, so sizes come in bands rather than at random.
  1 level = every row the same size.
- **Row shift:** each row moves sideways by a random share (`rowShift` %, 50 default) of its
  step, from the seed, so rows don't line up in columns.
- **Accents:** each motif has an `accents` % chance (5 default) to be drawn as a full circle
  instead. A small circle drawn with a wide nib reads as a solid dot.
- **Whole motifs only:** a motif is drawn only if all of it fits in the area; rows end on whole
  arcs, so the outline steps instead of cutting arcs in half. `cutMotifs` clips them to the
  shape instead.
- **Spacing from fill color** works as for other fills (darker shapes: smaller motifs).
- Same seed, same rows. Caps: 100 000 motifs per shape.
- Fill tab: Facing, Sweep, Step, Sizes, Smallest size, Row shift, Accents, Seed, Cut motifs at
  the outline. Switching to it raises the spacing to 8 mm (0.6 mm arcs would be a smudge). A
  note gives the nib angle that turns the arcs into crescents (0° for arcs opening left or
  right, 90° for up or down).

## More motifs and accents (done)

- `motif`: arc, S-curve, chevron or circle, all built in the arc's frame and turned by the
  facing. The S-curve is two half circles of half the radius meeting at the center, the top
  half bulging the arc's way (an S when opening right); turned half round it's the same S, so
  the Fill tab offers only upright or on its side. The chevron joins the arc's tips and middle
  with straight lines, so `motifSweep` sets its spread.
- `accentKind`: full circle (default, the first version's accent), dot, big (the motif at twice
  the size), gap (left out) or a mix. A mix draws one more random number only for accents, so
  seeds with other kinds keep their rows.
- A dot is a circle 40% of the motif's size. For motifs 4–6 nib widths across, its radius is
  then about a nib width, so a flat nib fills it in; much smaller and the nib smears it into a
  dash.
- Whole-motif checks sample every line every 0.25 mm, so a chevron's straight arms can't cut
  across a concave corner between their points.

## Keep stroke direction (done)

- `LayerSettings.keepDirection` (off by default), carried to the layer's toolpath. With it the
  optimiser never reverses an open line: the greedy order enters lines only at their start,
  merging only joins an end to a start, and 2-opt only reverses runs of closed paths. Dedupe,
  simplify and closed-start rotation already keep direction.
- Fill tab: a checkbox under Speed, and a button in the motif fields that turns it on.

## Later

- Noise outline: each row's start and end from 1D noise, so a plain rectangle grows a stepped
  silhouette without drawing one.
- Per-row sweep and facing variation.
- A scatter transform: seeded dropout and size variation for each copy that Tile and
  Tessellate make.
