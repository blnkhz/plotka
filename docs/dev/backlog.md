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

- **Text as shapes** (asked 2026-12-04; in progress, see `docs/dev/plans/text-shapes.md`): fill a text block's letters with any fill type, and let
  transforms (Tile, Tessellate…) work on text, which the page fit and transforms skip today.
  - Letter shapes: Thread outline's closed outlines (with holes) become fill regions;
    single-stroke fonts (Hershey, Thread, nib fonts) are thickened into a band first, with a
    Weight setting like Thread outline's.
  - Live, not one-way: a "Fill letters" switch on the text item, so the words, font, size and
    weight stay editable and the fill follows. The text layer carries its own fill, outline,
    speed and transform settings.
  - Later, a one-way "Convert to shapes" button that turns a text block into an ordinary
    artwork layer.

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
