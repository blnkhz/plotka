# Mazes

Make a labyrinth to plot, in a rectangle, a circle or any closed shape, such as a doodle or an
outline from an SVG. Click **Add maze…** at the top of the left panel. Each maze gets a layer of
its own, and so can its solution.

A basic shape has one way through, from the entrance to the exit. An irregular shape can have
more: a part joined to the rest by a neck narrower than a corridor gets a maze of its own, with
its own way in and out. With narrower corridors, the maze reaches through the neck.

## Shape

- **Shape**: **Rectangle**, **Ellipse**, **Triangle**, **Hexagon** or **Star**, sized by
  **Width** and **Height** in mm. For a circle, make them equal.
- **From a layer**: the maze fills the closed shapes of the layer you pick under **Layer**, such
  as a doodle or a layer of the open file. Text layers can't be used. The maze copies the shapes
  as they are now, so if you change them later, click **Take the shapes again**. Holes stay
  holes, and each separate shape gets its own maze and its own way through. The maze sits where
  the shapes are, so hide the original layer or leave it out of the plot: its outline would
  close the maze's doors.

## Cells

- **Cells**: the grid the maze is built on, in **Squares**, **Hexagons**, **Triangles** or
  **Rings**. Rings split circles into sectors, like the classic round labyrinth. Any grid works
  with any shape. Squares fit a rectangle exactly, as do triangles in a triangle and rings in an
  ellipse. In other shapes the outline cuts through the grid, and a cell that is mostly outside
  becomes a small nook of the cell next to it.
- **Corridor**: the width of the paths in mm. Narrower corridors mean more cells and a harder
  maze. A maze can have about 40,000 cells at most; past that the pad widens the corridors and
  tells you how wide they are.

## Paths

- **Style**: **Winding** makes long, twisting corridors with few branches. **Branching** makes
  many short dead ends, so the way through is harder to spot.
- **Entrance**: **On the edge** cuts the way in and the way out into the outer wall, far apart.
  **In the middle** starts in the center and leads out through the wall.
- **Layout**: a number that picks the maze. The same number always gives the same maze, and
  **Shuffle** picks another.

## Draw

- **Outer wall**: the shape's outline around the maze, with the doors cut into it. Untick it
  for a maze without a border.
- **Solution (on its own layer)**: adds the way through as a second layer, "Maze 1 solution",
  in red. You can plot it with another pen, plot the maze alone first by unticking the solution
  layer in **Layers**, or remove it.

## Using the maze

- **Add maze** puts "Maze 1" in the **Layers** panel, and "Maze 1 solution" when the solution is
  on, next to any artwork that's open. Passes, transforms and the page setup work on it as on
  any other layer. Fills don't: a maze is all lines, with nothing closed to fill, so the Fill
  tab greys out its fill settings for maze layers.
- To change a maze, select one of its layers, click **Edit maze…**, then **Update maze**.
- Removing the maze's layer removes the maze. Removing the solution layer turns the solution
  off. **Undo** brings either back.
- In the preview's Arrange mode, the maze and its solution move and resize together, so the
  solution stays in its corridors.
- Mazes are saved in the project.
