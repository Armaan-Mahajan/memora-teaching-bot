#!/usr/bin/env python3
"""thumb_check.py <thumbnail.jpg> [...] — will the cover survive Instagram's profile grid?

Instagram shows a reel's cover in the profile grid cropped to 3:4: 1080×1440, centred, i.e. rows 240…1680 of the
1080×1920 frame. This finds everything drawn on the thumbnail (pixels brighter than the black ground) and checks it all
sits inside that crop. It reports the title block (kicker, title, subtitle from y 250; the stage starts at y 520) and the
diagram (y ≥ 520) separately. The navy ground stays under LUMA (tools/make_ground.py).
Exit 1 if anything would be cut off. (The full 9:16 frame is what YouTube Shorts and the reel itself show.)
"""
import sys
from PIL import Image

CROP = (240, 1680); STAGE_TOP = 520; LUMA = 60

def rows_with_content(img, y0, y1):
    px = img.load(); w = img.size[0]
    return [y for y in range(y0, y1) if any(px[x, y] > LUMA for x in range(0, w, 2))]

bad = False
for path in sys.argv[1:]:
    img = Image.open(path).convert("L")
    if img.size != (1080, 1920): print(f"{path}: {img.size[0]}×{img.size[1]}, expected 1080×1920"); bad = True; continue
    title = rows_with_content(img, 0, STAGE_TOP); body = rows_with_content(img, STAGE_TOP, 1920)
    def span(r): return f"y {r[0]}–{r[-1]}" if r else "nothing drawn"
    t_ok = not title or (title[0] >= CROP[0] and title[-1] < CROP[1])
    b_ok = not body or (body[0] >= CROP[0] and body[-1] < CROP[1])
    print(f"{path}:\n  title:   {span(title)} → {'inside' if t_ok else 'CUT OFF by'} the 3:4 grid crop (y {CROP[0]}–{CROP[1]})"
          f"\n  diagram: {span(body)} → {'inside' if b_ok else 'CUT OFF by'} the crop")
    bad |= not (t_ok and b_ok)
sys.exit(1 if bad else 0)
