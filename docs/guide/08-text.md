# Text

Plotters draw text best with single-stroke lettering: each letter is a line the pen draws once,
instead of an outline that has to be filled. The app has six such styles, from the classic
Hershey fonts: **Sans**, **Sans bold**, **Serif**, **Serif italic**, **Script** and **Gothic**.
**Thread (connected)** joins every letter of a line into one stroke, **Thread outline
(connected)** draws the same letters as one outlined band, and **Thread gothic outline
(connected)** is an outlined blackletter on the same thread (see below). Four more, **Blackletter**, **Blackletter ornate**, **Gothic** and **Rotunda** (each marked
"parallel pen"), are drawn for a flat-nibbed pen (see below).

## Adding text

Click **+ Add text** under the layers (it works with no file open too). A text layer appears at
the top left of the margins and the Fill tab shows its settings:

- **Text**: type it here; new lines start new lines.
- **Style**: one of the twelve fonts.
- **Size**: the height of capital letters, in mm.
- **Line spacing** and **Letter spacing**: room between lines (in % of the normal) and extra
  room between letters (in mm).
- **Align**: lines lined up on the left, center or right.

Text sits on the paper at its real size: the page's **Fit** and **Scale** don't change it, and
it doesn't change how the artwork fits. The transforms leave it alone unless you tick **Repeat
with the transforms** (see below). To move, resize or turn it, use
**✥ Arrange** above the preview (or the **Position** numbers in the Fill tab). Like any layer it
has its own color, speed and plot checkbox; **✕** in the layer list deletes it (Undo brings it
back). Text is saved with the project.

## Thread: connected lettering

**Thread (connected)** is a plain monoline sans whose letters all stand on one line running
along the baseline, so each line of text is drawn as a single stroke without lifting the pen.
The pen goes back over a stem or a crossbar where it has to, to get to the next part of the
letter. Letters and figures are always joined to the line. Marks that float, like quotes,
dashes, the top dot of a colon and the bar of a question mark, are drawn as short strokes of
their own. The dots on i and j sit on their stems, so they stay joined. **Letter spacing**
lengthens the line between letters.

**Thread outline (connected)** draws the same letters as the outline of a band (about 6% of
the capital height wide) running along the baseline and through every letter, so each line of
text is one closed outline. Where a stroke would close a loop, as in o, a or the arch of n, it
stops short and leaves a small gap, as hand-drawn outline lettering does; otherwise the outline
would need a second line inside each loop. The baseline is never broken. It has two settings
of its own:

- **Weight**: how wide the band is, as a share of the capital height (6% by default, 1% to
  30%). The width in mm shows next to it. Thin bands at small sizes run together: with a
  0.3 mm pen, keep the band above about 0.6 mm. Letters get more room as the band grows, so
  neighbours don't run into each other. The gaps in loops grow with the band; a loop too
  small to open at a heavy weight stays closed (an outline inside it) rather than losing part
  of the letter, and a counter that the band almost fills is drawn solid.
- **Noise**: lets the band wander, like hand-drawn lettering, by up to this share of the
  capital height (0, clean lines, by default). The same text always wobbles the same way.
  Much noise can close a gap in a loop, giving that loop an outline inside it too.
- **Thread weight**: grows the thread along the baseline into a bar under the whole line, this
  thick below the thread (a share of the capital height; 0, a plain thread, by default). The
  letters stand on it and stay where they are; counters that opened onto the baseline are
  closed by the bar. The line is still one outline.

Every other style has **Noise** too: it moves the pen's lines about the same way, for
hand-drawn lettering.

Both Thread styles have the printable ASCII characters (as the Hershey styles do); others are
drawn as "?".

**Thread gothic outline (connected)** is an outlined textura: the letters are drawn as if with
a broad nib held at 40°, so stems are thick, joins and diagonals thin, and stems end in diamond
heads and feet. Capitals carry fine-pen ornaments: hairlines inside their counters and beside
their stems. A thin thread runs along the baseline and joins the letters of a line, and is left
out under each letter, so counters that open downwards (n, m, h) stay open while closed ones
(o, a, e) keep their outline inside, as blackletter's do. Ornaments that don't touch the letter
(and the dots on i and j) are outlines of their own. It has letters, figures and the common
punctuation (`. , : ; ! ? ' " - ( ) / + = * % &`); others are drawn as "?".

- **Weight**: how wide the nib is, as a share of the capital height (14% by default). Heavier
  nibs give thicker stems and wider letters.
- **Noise**: as for Thread outline.
- **Thread weight**: as for Thread outline.

## Filled letters and repeated text

- **Fill letters** turns the letters into shapes and fills them like any filled artwork: the
  fill settings (**Type**, spacing, angle, **Draw outlines of filled shapes** and the rest, see
  [Fills](04-fills.md)) appear below the text settings, starting from your default fill.
  Every font works. Thread outline's and Thread gothic's shapes are their outlines; every other font is thickened
  into letters **Weight** wide (15% of the capital height by default) and can be roughened with
  **Noise**, as for Thread outline. Counters (the inside of o, b, 8) stay open. The outlines
  are drawn by default; untick **Draw outlines of filled shapes** for fill only. The text stays
  editable: change the words, font or size and the fill follows.
- **Repeat with the transforms** runs the transform list (Tile, Symmetry, Kaleidoscope…) on
  this text too. Text is measured in mm on the paper and the artwork in its own units, so the
  text is transformed on its own, around itself: Tile repeats the text block to the right and
  down from where it sits, Symmetry mirrors it about its own middle. All text blocks with this
  ticked are transformed together, as one drawing.

## Gothic hands for a parallel pen

**Blackletter (parallel pen)** is an Old English (Textura) hand made only of broad-nib strokes,
for a flat-nibbed pen such as a Pilot Parallel in the plotter. Each stroke is the path the middle
of the nib follows. The thick stems, diamond heads and feet, and hairlines all come from the
nib's flat edge, so with a round pen the letters look like a thin skeleton.

- **Nib**: the nib's width (a Pilot Parallel size or your own) and the angle it's held at. These
  are the same settings as **Parallel pen** above the preview, and choosing one of these styles
  turns that preview on.
- **Size** with **From nib**: capitals are 7 nib widths tall and the x-height 5 (6 and 4 for the
  Gothic and the Rotunda), the classic proportion for each hand. The size follows the nib:
  change the nib width and the text resizes with it. Clear **From nib** to set your own size;
  fewer nib widths look heavier, more look lighter.
- The small preview under the size shows the text as that nib draws it.

**Blackletter ornate** is the same hand dressed up, still for a pen that never turns: diamond
thorns on the capitals' stems, swashes curling over their heads, forked ascenders, hairlines
joining the letters, and curled descenders. Every ornament is a stroke of the same nib at the
same angle: across the nib for a diamond, along its edge for a hairline, and curves that swell
and thin as they turn. The swashes reach about a nib above the capitals, so lines sit a little
further apart.

**Gothic** is the rounder, more compact hand of the usual broad-pen worksheets: the x-height is 4
nib widths and the capitals 6. Its capitals are round, with a wedge-shaped spike in their
counters, doubled stems, and hairline bars across letters like I, M, N and X (x and z have them
too). The figures and punctuation are the blackletter's.

**Rotunda** is the round Gothic, the same hand written with curves: arched shoulders on n, m
and h, bowls that swing round, an uncial d whose ascender sweeps back over the bowl, descenders
that curl under the letter, and big C-shaped capitals (C, E, G, O, Q, T) with a doubled inner
stroke and a spike. It has the Gothic's proportions and figures. The curves still need no pen
turns: their thickness swells and thins as they turn against the fixed nib.

Fit the pen with its edge at about 40° to the paper's horizontal, the angle the letters are
drawn for, and set the same angle in the app. The plotter can't turn the pen, so don't turn this
text with Arrange: the strokes would rotate but the nib wouldn't. All four have the English
letters, numbers and common punctuation; other characters are drawn as "?".

The fonts cover the English letters, numbers and punctuation. Accented letters are drawn without
their accents, and other characters as "?".

## Text in SVG files

Text in an SVG file is drawn the same way: in the closest of these styles (sans, serif, script;
bold and italic when the file asks for them), at its size, position and color. It won't look
like the file's own typeface, and a note says so. To keep the typeface, convert the text to paths
in your drawing app before saving (in Inkscape: **Path → Object to Path**; in Illustrator: **Type
→ Create Outlines**); it's then outlines, which can be filled or drawn around like any shape.

The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S.
National Bureau of Standards. The format of the font data was originally created by James Hurt,
Cognition, Inc.
