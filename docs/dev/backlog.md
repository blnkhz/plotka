# Backlog

Work not done yet, newest requests first. Story IDs refer to the spec; "new" items came up while
building. Each item gets a plan in `docs/dev/plans/` when it's picked up.

## New features

These come from the earlier web tools at https://blnkhz.github.io/plotter-tools/ (source:
`blnkhz/plotter-tools`). They're new ways to bring artwork in, so they'd sit next to Open… and
Doodle…, and their output goes through the usual fills, transforms, optimisation and plotting.

- **3D slicer**: done (see `docs/dev/plans/3d-slicer.md`).
- **Image dithering**: done (see `docs/dev/plans/image-dithering.md`).

## Requested

- **Text as shapes** (asked 2026-12-04): done, see `docs/dev/plans/text-shapes.md`. Fill
  letters with any fill type, and repeat text with the transforms. Still open: a one-way
  "Convert to shapes" button.
- **Scatter for Tile and Tessellate**: done, see `docs/dev/plans/scatter.md`.

## Website (plotka.app)

The site's source is in `~/dev/plotka-site` (Astro, not under git; how it's deployed isn't
written down yet). Noted 2026-12-05.

- **Wrong now**: the homepage and `public/llms.txt` say "Thirteen fills" and list zigzag.
  Zigzag was folded into Lines before v0.6.0, so v0.6.0 has twelve: lines, crosshatch,
  triangles, hexagons, waves, noise, flow, concentric, spiral, ripples, dots and stipple.
- **With the next release** (everything merged since v0.6.0, PR #5 onwards):
  - Fills: Motif rows makes thirteen. Tile and Tessellate gain Leave out; Tessellate also gains
    rotation and size jitter.
  - Text tab ("6 Hershey styles · 4 parallel-pen hands"): Thread, Thread outline and Thread
    gothic outline (connected fonts); Weight, Noise and the thread weight bar; Fill letters; Repeat
    with the transforms. The Hershey fonts page could show the Thread fonts too.
  - Doodle: noise, and settings for each selected shape.
  - Machines section: the calibration sheet is in the app now (Machine tab or the start screen,
    A4 or Letter), not only in the repo.
  - Version numbers: "v0.6.0", the download file names and sizes, and `softwareVersion` in the
    structured data.
  - `llms.txt`: the same changes in its "What it does" list.

## Remaining spec stories (P2 and later)

- PROJ-3 pen library (name, color, tip width, preferred speed, pen heights)
- LATER-1 to LATER-8 (LATER-6 single-stroke text is done): multi-pen plotting with pen-swap
  prompts, split by color, registration marks, more import formats, a browser version
- LATER-5 signed builds: the release script signs and notarizes (`docs/releasing.md`); needs
  the Developer ID certificate set up, then the README's "Open Anyway" steps can go

## Not planned for now (decided 2026-11-02)

- **Other plotters**: only the AxiDraw V3/A3 is tested. The other AxiDraw and NextDraw profiles
  (and the NextDraw 1117 travel, 430 × 297 mm assumed) stay marked untested until owners test
  them and send a pull request. The same goes for DRIVER-6, the brushless pen-lift upgrade on
  AxiDraws.
- **SETUP-6 Windows and Linux builds**: macOS only.
