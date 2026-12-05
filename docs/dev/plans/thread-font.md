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

## Later

- More characters (accented letters drawn, not stripped).
- Joins at the x-height for lowercase, like a connected script, as a second style.
