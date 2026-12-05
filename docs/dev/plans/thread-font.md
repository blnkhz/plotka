# Thread: a connected font

Asked for (2026-12-04) after the user found a hand-drawn font whose letters all stand on one
line along the baseline, so a line of text is one stroke. That font is "All rights reserved",
so it isn't bundled or traced: Thread is an original design on the same idea, a clean monoline
sans instead of the wobbly hand-drawn one.

- **Glyphs** (`text/thread.ts`): plain skeletons (lines, elliptical arcs, a few Béziers) in
  units, y down: baseline 0, x-height −5, capitals −7, ascenders −7.5, descenders +2.5. Each
  glyph gets 0.6 units of baseline on each side. Arcs get a point on every multiple of 5°, exact
  at the quarter turns, so a bowl's bottom lands on the baseline and joins it.
- **Routing** (`text/route.ts`, `routeStrokes`): the glyph's lines plus the baseline from
  (0, 0) to (advance, 0) become a graph (split where lines cross, touch or share a stretch, the
  shared stretch kept once). The part holding the baseline is drawn as one trail from (0, 0) to
  (advance, 0): route inspection, pairing the odd nodes by shortest paths (exact up to 16 odd
  nodes, greedy beyond) and doubling those paths, then Hierholzer. Parts that float become
  their own strokes. Glyphs are routed once and cached.
- **Rules**: letters and figures are one stroke (tested); i and j carry their dot on the stem
  as a small ring; quotes, dashes, `= + * < > ^ ~`, the top dot of `: ;` and the bar of `! ?`
  float.
- **Layout**: a connected font's glyphs are chained, so each line of text is one polyline;
  letter spacing is bridged along the baseline. Floating marks are separate lines.
- **Optimiser**: dedupe (OPT-3) used to cut a path wherever it went back over itself, which
  broke a line of Thread into dozens of strokes. It now only drops segments an earlier path
  drew.
- Offered in the Text style list after the Hershey styles as "Thread (connected)"; saved in
  projects like the others.

## Thread outline

The user's reference was outlined lettering (each glyph one closed contour), so there's an
outline style too: "Thread outline (connected)".

- `openLoops` (`text/route.ts`) turns a glyph's lines into a tree: Kruskal, baseline first,
  then shortest lines, so the lines left out (one per loop) are the longest. Each is cut back
  from its busier end until its new end is at least two band widths from every other line (and
  from the node it left), leaving a gap. A line that never gets clear is dropped.
- The layout grows the row's tree lines (plus the baseline under the whole row, so letter
  spacing is bridged) into a band 0.42 units wide (6% of the capital height), round-ended,
  with Clipper's open-path offset (`strokeOutline` in `geometry/polygon.ts`), and draws the
  band's rings as closed lines. Letters and figures give one ring per line of text (tested).

- **Weight** (`TextItem.outlineWeight`, % of the capital height, default 6, 1–30): the band
  width; loops are opened for that width, cached per character and width. The space on each
  side of a letter grows with the band (0.55 bands + 0.4 units, at least 0.6).
- **Opening loops at any weight** (fixed after heavy weights lost the e's bowl and the x's
  legs: a line that never got clear was dropped). Each loop's line is opened the cheaper of two
  ways, counting only length that shows (more than 3/4 band from other lines): cut back from
  its joining end until 1.5 bands clear, or a gap 1.5 bands long where it's clearest, with both
  new ends clear of the rest and of the line beyond the gap (not across a sharp corner). If
  neither works, it's tried again at 1.15 bands (a stem beside a bowl); if that fails too the
  line is kept whole and the loop stays closed. Holes smaller than the band's width squared
  are left out (drawn solid). Up to 18% every letter and figure is one outline; nothing is ever
  dropped (tested: at 6–30% a letter loses at most two gaps a loop).
- **Noise** (`outlineNoise`, % of the capital height, default 0, 0–30): before the band is
  grown, the row's lines are resampled every 1/40 of the capital height and moved by a 2D
  Perlin field (fixed seed, features a third of the capital height across), the same field for
  every point, so lines that meet still meet.

## Later

- More characters (accented letters drawn, not stripped).
- Joins at the x-height for lowercase, like a connected script, as a second style.
