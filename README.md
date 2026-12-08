<img src="apps/desktop/build/icon.svg" alt="Plotka logo" width="112">

# [Plotka](https://plotka.app)

[![Latest release](https://img.shields.io/github/v/release/blnkhz/plotka?label=release&color=6bb797)](https://github.com/blnkhz/plotka/releases/latest)
[![CI](https://github.com/blnkhz/plotka/actions/workflows/ci.yml/badge.svg)](https://github.com/blnkhz/plotka/actions/workflows/ci.yml)

A desktop app for pen plotters. Doodle, load SVG artwork, set up the paper and fills, preview exactly
what the pen will draw, and plot directly over USB, with no vendor software or Inkscape
extension needed.

![Plotka welcome screen: an example plot and Open…, Doodle… and + Text](docs/screenshots/welcome.png)

**Status:** early releases for macOS, tested on an AxiDraw V3/A3. Download the app from
[GitHub releases](../../releases/latest). Each release also has a Windows build that hasn't
been tried on a real Windows PC yet: [testers wanted](#install).

## Features

- Open SVGs from Illustrator, Inkscape, Figma, Affinity Designer and code, or draw a doodle and
  turn it into clean curves or straight lines. Place rectangles, ellipses, triangles, hexagons
  and stars, and merge, cut or intersect shapes. Draw an outline in several strokes, or draw
  half of it with Mirror on and get the whole shape. Noise makes the lines wander like a shaky
  hand, and each shape can have its own smoothing, noise and fill

  ![Doodle pad: a circle with a star cut out of it, a house merged from a square and a triangle, and two hand-drawn lines, with the shape buttons and vector settings](docs/screenshots/doodle.png)

- Layers: each doodle, text or file is a layer with its own fill, pen color, speed and place
  on the page; rename or duplicate them

  ![Three doodle layers on one page: a blue circle in lines, a pink star in ripples and a green hexagon in crosshatch, next to the Layers panel](docs/screenshots/layers.png)

- Mazes in a rectangle, circle or other basic shape, or inside the closed shapes of a doodle or
  an SVG, built from square, hexagonal, triangular or ring-shaped cells. The solution can go on a
  layer of its own, so you can plot it in another color or leave it out

  ![Maze pad: a round labyrinth with its solution in red](docs/screenshots/maze.png)

- Pictures (PNG, JPEG, WebP...) become pen marks: ordered or diffusion dithering, or halftone,
  with circles, squares, dots, lines, × or +

  ![Image pad: a gradient picture turned into halftone circles](docs/screenshots/image.png)

- 3D models (OBJ, STL, PLY, glTF / GLB, 3MF) become parallel slices drawn from any angle, with
  hidden lines removed or the full mesh

  ![3D model pad: a cube on the left, its parallel slices as they will be plotted on the right](docs/screenshots/3d-model.png)

- Paper presets, margins, fit and alignment
- Text in six single-stroke Hershey fonts, typed in the app or read from SVG text. Three
  connected fonts, Thread, Thread outline and Thread gothic outline, draw each line of text as
  one stroke or one outline. For a parallel pen there are four hands made of broad-nib strokes
  and sized from the nib: Blackletter, Blackletter ornate, Gothic and Rotunda. Every font can
  have noise, letters can be filled with any fill, and text can be repeated with the transforms

  !["Hello plotter" in the Script Hershey font, with the text settings](docs/screenshots/text.png)

  !["Plotka, Anno Domini, minimum" in the Gothic for a parallel pen, a 3.8 mm nib at 40°, with the nib preview](docs/screenshots/pen-gothic.png)

- Fills: lines (or a zigzag), crosshatch, triangles, hexagons, waves (smooth, zigzag, square),
  noise, flow, concentric, spiral, ripples, dots, stipple and motif rows (arcs, S-curves,
  chevrons or circles in rows, which a parallel pen turns into crescents). Spacing can follow
  the fill color, the pen can stay down between lines with rounded turns, and shapes on top hide
  the ones underneath, as they do in the file

  ![A circle and a triangle filled with ripples, with the fill settings](docs/screenshots/fill.png)

- Passes: plot a layer several times with slight shifts in different colors, for gradients and
  moiré

  ![A shape filled with lines and plotted in three passes, in blue, black and red](docs/screenshots/passes.png)

- Transforms: tile on a grid, or tessellate with all 17 wallpaper patterns (square, triangle and
  hexagon rotations, kaleidoscopes, glides). Leave out copies at random, or vary their size and
  angle

  ![Artwork tessellated with a hexagonal kaleidoscope pattern across the page](docs/screenshots/tessellate.png)

- Path optimization to cut pen-up travel
- A preview and time estimate from the same motion plan the plotter follows

  ![A paused plot: the pen position in the preview, progress, stats per layer and path optimization](docs/screenshots/plot.png)

- Direct USB control: connect, jog, pen-height sliders, start / pause / resume / stop, the
  machine's pause button, and a calibration sheet for A4 or Letter to check a new plotter

  ![Machine tab: connection, jog buttons, pen height sliders and the machine profile](docs/screenshots/machine.png)

- Projects with undo and redo, a searchable help guide built in, and a log file for bug reports

## User guide

The guide is in the app (**Help**, ⌘?) and in [docs/guide](docs/guide/01-getting-started.md).

![The help guide open on Getting started, with the list of topics and a search box](docs/screenshots/help.png)

## Supported machines

| Machine                             | Status                |
| ----------------------------------- | --------------------- |
| AxiDraw V3/A3 (standard servo lift) | Primary, tested       |
| Other AxiDraw models                | Untested, PRs welcome |
| Bantam Tools NextDraw               | Untested, PRs welcome |

Any EiBotBoard (EBB) based plotter should work with a machine profile. See
[CONTRIBUTING.md](CONTRIBUTING.md#adding-a-machine-profile).

## Install

Download it from the [latest release](../../releases/latest).

**macOS** (Apple Silicon and Intel): download the `.dmg`. From v0.5.0 the app is signed and
notarized: open the `.dmg`, drag Plotka to Applications and open it like any other app. (v0.4.0
and older aren't signed. Right-click the app and choose **Open** the first time.)

**Windows** (10 and 11, 64-bit), testers wanted: each release also has a Windows installer,
`Plotka-…-x64-setup.exe`, built from the same code. It passes the automated tests on Windows,
but it hasn't met a real Windows PC or a plotter yet. Have one? Give it a go and share what
works and what doesn't: **Help › Report a Problem** opens the bug report form and shows the log
file to attach. Fixes for Windows depend on reports and pull requests from people who use it.

The installer sets Plotka up for your user only, without asking for admin rights. It isn't
signed, so Windows SmartScreen says it "protected your PC" the first time: click **More
info**, then **Run anyway**. The plotter needs no driver; it should show up as a COM port.

Linux isn't planned for now, but pull requests that add it are welcome.

## How it works

```mermaid
flowchart LR
  A[SVG, doodle, picture,<br>text or 3D model] --> B[Document model<br>paths in mm]
  B --> C[Fills, passes<br>and transforms]
  C --> D[Optimize<br>order and joins]
  D --> E[Motion plan]
  E --> F[Preview and<br>time estimate]
  E --> G[EBB commands<br>over USB]
```

- `packages/core` is pure TypeScript with no Electron, DOM or Node APIs: importers, fills,
  transforms, path optimization and the document model. It's where most of the unit tests are.
- `packages/plotter` speaks the EiBotBoard protocol and plans the motion: acceleration,
  cornering speed and pen lifts, in short timed moves the board can queue.
- The preview and the plotter use the same motion plan, so the time estimate comes from the
  moves the plotter will make, and playback shows the real drawing order.
- A simulated plotter runs the same plan without hardware. The tests use it, so nothing in
  CI ever moves a real pen.
- `apps/desktop` is the Electron app. Heavy work (fills, slicing, planning) runs off the main
  thread so the window stays responsive.

The choices behind it are in [docs/decisions.md](docs/decisions.md), and every hardware value
and where it came from is in [docs/hardware-notes.md](docs/hardware-notes.md).

## How it's built

I built Plotka with Claude Code, from a spec I wrote ([docs/dev/spec.md](docs/dev/spec.md)). It
describes the product and its architecture, and lists the features as user stories with
acceptance criteria. Claude Code and I worked through it one story at a time, with a short plan in
[docs/dev](docs/dev) before each larger feature.

I decided what to build and in what order, shaped how plots look and feel, documented the
architectural decisions ([docs/decisions.md](docs/decisions.md)), reviewed the code and tested
it on a real AxiDraw. Claude Code wrote most of the code.

CI runs the unit tests and the end-to-end tests, which drive the real app, on every push.

## Development

Requirements: Node 22+, pnpm (`corepack enable pnpm`).

```sh
pnpm install
pnpm dev          # run the app with hot reload
pnpm test         # unit tests (Vitest)
pnpm lint         # ESLint
pnpm typecheck    # TypeScript
pnpm build:mac    # universal (Apple Silicon + Intel) .dmg in apps/desktop/release
pnpm build:win    # Windows x64 installer in apps/desktop/release (builds on macOS too)
pnpm release 0.5.0  # bump, commit and tag a release; see docs/releasing.md
pnpm release:publish  # build, sign, notarize and upload it as a draft release
```

### Repo layout

```
apps/desktop/       Electron main, preload and React renderer
packages/core/      Pure TypeScript geometry: import, fills, optimize, transforms
packages/plotter/   Driver interface, EBB protocol, motion planner, simulator
docs/               User guide, decisions, hardware notes; dev/ has the spec and plans
```

## License

[MIT](LICENSE). AxiDraw is a trademark of Evil Mad Scientist Laboratories, NextDraw is a
trademark of Bantam Tools. This project is not affiliated with either.
