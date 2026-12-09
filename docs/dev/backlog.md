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

- **Maze generator** (asked 2026-12-08): done, see `docs/dev/plans/mazes.md`.
- **Text as shapes** (asked 2026-12-04): done, see `docs/dev/plans/text-shapes.md`. Fill
  letters with any fill type, and repeat text with the transforms. Still open: a one-way
  "Convert to shapes" button.
- **Scatter for Tile and Tessellate**: done, see `docs/dev/plans/scatter.md`.

## Website (plotka.app)

The site's source is in `~/dev/plotka-site` (Astro, not under git). How it's deployed isn't
written down yet.

- **Updated for v0.7.1** (2026-12-06), not deployed yet. The release is published, so the
  site can go live now. The homepage links to the v0.7.1 downloads. The site now has thirteen
  fills with Motif rows (zigzag is part of Lines), Leave out and jitter for the transforms,
  Doodle noise and settings per shape, the Thread fonts, Fill letters and repeated text, and the
  calibration sheet in the app, with photos of a plotted sheet on the homepage and the AxiDraw
  and NextDraw pages. `llms.txt` and the version numbers are updated too.
- The fonts page has a Thread section. Its samples come from the app's code: run
  `npm run samples` in the site after the fonts change (the script is
  `scripts/font-samples.ts`).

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
