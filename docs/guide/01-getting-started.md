# Getting started

Plotka turns artwork into pen plots: open an SVG (or draw one), set up the paper and
fills, check the preview, and plot over USB.

## When the app opens

A start screen shows an example plot and ways to begin: **Open…**, **Doodle…**, **+ Text**, or
one of your recent files. With a new plotter, **Plot the calibration sheet: A4** (or
**Letter**) opens a test page to check it with (see
[Calibration sheet](10-machine.md#calibration-sheet)) and shows the Machine tab, ready to
connect. Press Esc or click outside it to go straight to the app. Untick
**Show at start** to skip it next time.

## The window

- **Toolbar** (top): Open, Save, Undo / Redo, Help, the file name, and a summary of the
  plot: number of paths, how far the pen draws, how far it travels with the pen up, and the
  estimated time.
- **Left panel**: **Add doodle…** to draw by hand (each doodle is a layer), **Add maze…** to make
  a labyrinth (see [Mazes](08-mazes.md)), the layers of your artwork, and the transforms (Tile,
  Tessellate and the rest).
- **Preview** (middle): exactly what the pen will draw, on the paper.
- **Right panel**: four tabs. **Page** (paper and placement), **Fill** (fills and passes for the
  selected layer), **Machine** (connecting and moving the plotter) and **Plot** (starting a plot,
  stats and path optimization).

## Light, dark and colour themes

The app follows the system's light or dark setting. Under **View > Appearance** you can pick
**Light** or **Dark** for the app only, or one of six colour themes: **Matcha Mauve**, **Cyber
Lime**, **Butter Cobalt**, **Bubblegum Tomato**, **Ube Mint** and **Ice Tangerine**. **Use
System Setting** follows the system again. The choice is kept for next time. The paper in the
preview stays white (or nearly) in every theme, so the preview still looks like the plot.

## Your first plot

1. **Open artwork**: click **Open…** (⌘O) or drop an SVG on the window. Or click **Add
   doodle…** at the top of the left panel and draw something.
2. **Set up the page**: in the **Page** tab, pick the paper size and orientation, and the
   margins. By default the artwork is scaled to fit inside the margins.
3. **Fill shapes** (optional): select a layer, open the **Fill** tab and pick a fill type.
4. **Connect**: plug in the plotter and switch it on. In the **Machine** tab, click
   **Connect**.
5. **Set the pen heights**: drag the **Up** and **Down** sliders until the pen clears the paper
   when up and just touches it when down.
6. **Set home**: click **Motors off**, slide the carriage by hand to the top-left corner of the
   paper. That spot is home: the top-left corner of the page in the app.
7. **Plot**: in the **Plot** tab, click **Start plot**. Pause any time with **Pause**, the
   Space bar or the button on the plotter.

Save your work with **Save** (⌘S). See [Projects and undo](13-projects.md).

## Without a plotter

Everything except plotting works without a plotter. To try plotting, choose **Simulated plotter**
in the Machine tab: it behaves like the real one, in real time.
