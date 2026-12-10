#!/usr/bin/env python3
"""fill_check.py <sheet_dir> — does the subject fill the stage on every line? (FORMAT.md "Fill the frame")

plan.sh check renders one frame 60% through every voiceover line (sheet/NN-<line id>.jpg, plus zz-end for the end card,
which is skipped, and 00-open, frame 0: the cold open must already be the full picture). Inside the stage band (x 60–1020, y 520–1330) a pixel counts as drawn when it is coloured
(saturation > SAT and value > VMIN: every kit colour, including a <Region>/<Sector> fill at 45% over the ground; never the navy
ground itself) or bright
(luma > BRIGHT: white text, light lines, highlights). Dark neutral greys never count: the grid (#16161d), axes (#3f3f46) and tick labels
(#52525b) are scaffolding, so a full-width axis can't make a small subject look wide. The title and caption sit outside
the band.
A frame fails when the drawn pixels cover less than MIN_AREA of the band, or their bounding box spans less than MIN_SPAN
of the band's width and of its height. Exit 1 naming each failing frame and its numbers.

Calibration (2026-12-07): the old times-i covered 0.1–1.9% on every line; the reference Shorts' frames covered 25–42%
with spans of 80–100%; the reworked times-i and brachistochrone cover 5.8–37% with spans of 51–100%. 4% / 50% sits well
below the references and well above an empty frame.
2026-12-10: the navy ground (value ≤ 62) needs VMIN 72; the stage starts at y 520, under the kicker / title / subtitle block.
"""
import glob, os, sys
from PIL import Image, ImageChops

BAND = (60, 520, 1020, 1330)       # x0, y0, x1, y1 at 1080×1920 (kit tokens BAND.stage: under the title block)
SAT, VMIN, BRIGHT = 80, 72, 120     # VMIN over the navy ground (public/ground.jpg, value ≤ 62: tools/make_ground.py)
MIN_AREA, MIN_SPAN = 0.04, 0.50


def measure(path):
    im = Image.open(path).convert('RGB').resize((540, 960)).crop(tuple(v // 2 for v in BAND))
    _, sat, val = im.convert('HSV').split()
    coloured = ImageChops.multiply(sat.point(lambda v: 255 if v > SAT else 0), val.point(lambda v: 255 if v > VMIN else 0))
    mask = ImageChops.lighter(coloured, im.convert('L').point(lambda v: 255 if v > BRIGHT else 0))
    w, h = mask.size
    box = mask.getbbox()
    if not box: return {'area': 0.0, 'span_w': 0.0, 'span_h': 0.0}
    return {'area': mask.histogram()[255] / (w * h), 'span_w': (box[2] - box[0]) / w, 'span_h': (box[3] - box[1]) / h}


def judge(m):
    if m['area'] < MIN_AREA: return f"subject covers {m['area']:.1%} of the stage (needs {MIN_AREA:.0%})"
    if max(m['span_w'], m['span_h']) < MIN_SPAN:
        return f"subject spans {m['span_w']:.0%} × {m['span_h']:.0%} of the stage (needs {MIN_SPAN:.0%} one way)"
    return None


def main(d):
    frames = [f for f in sorted(glob.glob(os.path.join(d, '*.jpg')) + glob.glob(os.path.join(d, '*.png')))
              if not os.path.basename(f).split('.')[0].endswith('zz-end')]
    if not frames: print(f'fill check: no frames in {d}'); return 2
    bad = [f'{os.path.basename(f).rsplit(".", 1)[0]}: {why}' for f in frames if (why := judge(measure(f)))]
    if bad:
        print('EMPTY FRAME — make the subject bigger or fill it (Region, Sector, bloom); never add unrelated shapes '
              '(FORMAT.md "Fill the frame"). Frames:')
        [print('  - ' + b) for b in bad]; return 1
    print(f'fill check ok ({len(frames)} frames)'); return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
