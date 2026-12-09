# Mazes

Goal (asked 2026-12-08): a labyrinth generator. Pick the shape: a basic one (rectangle,
ellipse, triangle, hexagon, star) or the closed shapes of a doodle or a file layer. A checkbox
for the solution, which is a layer of its own so it can be plotted with another pen.

Decided with the user: mazes are layers next to the artwork and can be edited again (like
doodles, not like the image and 3D pads, which replace the artwork); square, hexagonal,
triangular and ring cells for any shape; the entrance and exit are placed automatically.

- **Core** (`packages/core/src/maze/`, pure, tested):
  - **Grid**: cell polygons and the edges between them (from shared sides, or built directly
    for rings). Squares in a rectangle and triangles in a triangle are fitted to whole cells;
    rings in an ellipse are stretched to it. Other combinations are centered on the shape.
  - **Cut to the shape** (Clipper2): a cell takes part if at least 35 % of it is inside. Two
    cells are joined only if at least half their shared edge is inside. Cells and edges away from
    the outline skip the clipping (a bucketed index of the outline's segments says which).
  - **Separate parts** (two shapes, a neck too thin for a corridor) each get a maze of their own;
    parts under three cells are dropped.
  - **Tree**: **Winding** is a depth-first search (long corridors); **Branching** is randomized
    Prim (many short dead ends). Seeded, so the same layout number gives the same maze.
  - **Nooks**: a cell that is mostly outside opens into the neighbor it shares the most edge with,
    so there are no closed pockets along the outline.
  - **Walls**: every edge the tree doesn't pass through, cut to the shape, except pieces that
    run along the outline. The outline is drawn on its own, with the doors cut into it.
  - **Doors**: a cell can have a door if the line from its center to the nearest point of the
    outline crosses no wall, and no wall ends in the doorway (0.6 corridor wide). Entrance and
    exit are far apart along the tree and on the page (at least half the doors' spread apart when
    possible). **In the middle**: the entrance is the cell nearest the middle, with no door.
  - **Solution**: the tree path between them through cell centers and edge midpoints, rounded
    (Chaikin, twice), reaching half a corridor out of each door.
  - **Cap**: about 40,000 cells; past that the corridors are made wider and the pad says so.
- **Layers** (`maze/layer.ts`): a `MazeLayerItem` (settings, box size, and for a custom shape a
  copy of the rings with the source layer's name) gives `maze-<id>` (walls, black) and, with the
  solution on, `maze-<id>-solution` (red). Layers carry `maze: { id, part }`. Basic shapes sit
  at the origin like the doodles' artboards; custom shapes sit where their shapes are.
- **App**: **Add maze…** / **Edit maze…** next to **Add doodle…**. The pad previews live (the
  work is deferred so typing stays quick). Removing the walls layer removes the maze; removing
  the solution layer turns the solution off. Undo, duplicate, autosave and projects (`mazes`,
  validated and clamped when read) cover mazes. Arranging one of a maze's layers moves its
  partner with it, so the solution stays in the corridors.
- **Not done**: text layers can't be used as a shape (they live on the paper, not in the
  artwork's coordinates); a custom shape is a copy, so changing the doodle later needs **Take
  the shapes again**.
- **Tests**: core (perfect maze: every cell reachable and exactly 196 walls in a 15 × 15
  rectangle; the solution never crosses a wall and starts and ends outside, for every grid and
  basic shape; holes; separate parts; seed; cap; layers); app store tests (add, edit, solution
  layer on and off, remove, duplicate, a doodle's shape); project round trip and damaged mazes;
  an e2e test that makes a round maze with its solution, edits it, and fills a doodle.
