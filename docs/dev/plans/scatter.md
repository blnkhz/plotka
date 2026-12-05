# Scatter for Tile and Tessellate

Seeded dropout and size variation for each copy that Tile and Tessellate make, so repeats look
hand-placed. From the motif rows plan's Later list.

## Settings, not a step of its own

A separate Scatter step after Tile can't tell the copies apart: Tile's output is one drawing
per layer. So scatter lives in the two transforms that make copies.

- **Tile** already had Rotation jitter, Size jitter and Seed. New: `dropout` ("Leave out", %,
  0 by default).
- **Tessellate** gets `rotationJitter` (°), `scaleJitter` (%), `dropout` (%) and `seed`, all
  off by default. Jitter turns and resizes a copy about its piece's middle, after clipping to
  the piece.

## Random numbers per copy

`copyRandom(seed, salt, ...coordinates)` hashes the seed with the copy's place (Tile: row and
column; Tessellate: lattice cell and symmetry op), so a copy's numbers don't depend on how many
copies come before it. Growing the grid keeps the gaps already there.

Tile's existing jitter still comes from its sequential generator, drawn for every tile in the
same order whether a tile is left out or not, so old projects look the same and leaving tiles
out never changes the jitter of the others.

## The page fit

With Leave out on, the result carries a `frame`: the whole grid, left-out copies included
(Tessellate with Trim: the trimmed rectangle). The page fit places that, so the pattern keeps
its size and place when copies at the edge happen to be left out, as the kaleidoscope's frame
does.

## Later

- Leave out more toward an edge or a point (a fade), instead of evenly.
