#!/usr/bin/env python3
"""caption_check.py <capcheck_dir> — does anything the scene draws touch a caption?

stills.mjs (sheet mode) renders every sheet frame and every carousel / image slide twice: as delivered, and with the
caption hidden (NN-<name>.png, NN-<name>-nocap.png). The caption's own pixels are where the two differ. Anything drawn
in the caption-less frame (brighter than the black ground and faint grid) within MARGIN px of a caption glyph is a
collision: a label, formula or readout over or crowding the words. Carousel and image slides show the WHOLE line as the
caption, so a long line grows upward into the stage; that is the usual cause.
Exit 1, naming each frame and the rows involved, if any frame collides.
"""
import glob, os, sys
from PIL import Image, ImageChops, ImageFilter

MARGIN, LUMA, DIFF, MIN_PX = 24, 60, 40, 30      # px at full size; MIN_PX counted at half size

def check(full, nocap):
    a = Image.open(full).convert('L').resize((540, 960)); b = Image.open(nocap).convert('L').resize((540, 960))
    cap = ImageChops.difference(a, b).point(lambda v: 255 if v > DIFF else 0)
    if not cap.getbbox(): return None, None                 # no caption on this frame
    near = cap.filter(ImageFilter.MaxFilter(2 * (MARGIN // 2) + 1))   # the caption grown by MARGIN
    drawn = b.point(lambda v: 255 if v > LUMA else 0)
    hit = ImageChops.multiply(near, drawn)
    px = hit.histogram()[255]
    box = hit.getbbox()
    return cap.getbbox(), (px, box) if px >= MIN_PX else None

bad = []
for full in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    if full.endswith('-nocap.png'): continue
    nocap = full[:-4] + '-nocap.png'
    if not os.path.exists(nocap): continue
    capbox, hit = check(full, nocap)
    name = os.path.basename(full)[:-4]
    if hit:
        px, (x0, y0, x1, y1) = hit
        bad.append(f'{name}: scene drawing within {MARGIN}px of the caption (caption rows y {capbox[1] * 2}–{capbox[3] * 2}, '
                   f'collision at x {x0 * 2}–{x1 * 2}, y {y0 * 2}–{y1 * 2})')
if bad:
    print('CAPTION COLLISION — move the label/formula/readout away from the caption (or, on a carousel/image slide, shorten '
          'the line so its whole-line caption is shorter). Frames:')
    [print('  - ' + b) for b in bad]; sys.exit(1)
print(f'caption check ok ({len(glob.glob(os.path.join(sys.argv[1], "*-nocap.png")))} frames)')
