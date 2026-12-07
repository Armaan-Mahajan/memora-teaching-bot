# Fill the frame (short design)

## Why
Armaan: our learning reels look "okay at best" next to the reference Shorts, mostly because our frames are mostly empty.
Side by side, the layout is the same as theirs (title, one subject, word-timed caption, black, colour coding); the gap is
the middle of the frame. Their subject fills the band between title and caption; ours is a small dot or a thin arc in a
740 px boxed grid, with dead black around the box.

## Goals
- The subject fills the band between the title and the caption, on every line.
- Thick, filled, lit shapes instead of hairlines.
- The grid is a tool a line asks for, not a box that's always on.
- Empty frames are caught by a check before rendering, not by eye after.

## Non-goals
- 3D (next step, separate design).
- Moving the Memora mark: it stays at y 1525. Instagram draws the username/caption from about y 1590, YouTube its
  channel name; lower, it would be covered. (Discussed; Armaan accepted.)
- Changing the title, captions, colours, script rules or end card.

## Anti-goals
- Filling the frame with clutter (extra labels, decorations, background patterns) to pass the check. One subject, big.
- Loosening the accuracy contract: positions still come from data.json.

## Approach (agreed)
One sensible way: change the frame rules, the kit defaults and the checks the routine already runs. No new tools.

1. **Stage band** grows from y 440–1290 to **y 340–1330** (990 px), full safe width (x 60–1020).
2. **FORMAT.md** gets a "Fill the frame" section: the subject spans most of the band; no box or always-on grid (axes and
   grid appear only in lines that use them, then fade); filled areas over lines; every line changes the picture.
3. **Kit defaults** get heavier: thicker arcs, arrows and dots; a faint grid that's off unless asked for; a bloom filter
   and a filled-region primitive so areas, not strokes, carry the colour.
4. **`fill_check.py`**, run by `plan.sh check` on every sheet frame (end card excluded): the lit content inside the stage
   band must span a minimum share of the band and cover a minimum area, or the check fails with the frame and the line.
5. **The two existing reels** (times-i, brachistochrone) are updated to pass, since the routine reads them as examples.

## Builder's calls (Claude's, to check)
- Exact thresholds for the fill check, calibrated so the old times-i opening fails and the reference frames pass.
- Exact stroke widths and glow strength.
- The stage top at 340 assumes a title of at most two lines; a longer title is already refused by check_script.
