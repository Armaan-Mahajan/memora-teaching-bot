#!/usr/bin/env python3
"""make_ground.py [out.jpg] — the teaching reels' backdrop (public/ground.jpg), made once and committed.

A deep navy ground with a soft light falling from above the title, slow cloudy texture, a fine grain and a vignette: the
"lit page" every diagram sits on (FORMAT.md "The look"). Deterministic (seeded), so re-running gives the same file.
It stays dark enough that tools/fill_check.py never counts it as drawn (value ≤ GROUND_VMAX, below its VMIN) and
tools/thumb_check.py never sees it as content (luma under its threshold).
"""
import sys
import numpy as np
from PIL import Image

W, H = 1080, 1920
GROUND_VMAX = 62          # the brightest channel anywhere stays under this (fill_check.VMIN is 72)


def smooth_noise(rng, w, h, cells):
    """value noise: a coarse random grid, bicubic-upscaled (one octave)"""
    g = rng.random((cells[1] + 1, cells[0] + 1)).astype(np.float32)
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255


def ground(seed=7):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    # light from above the title, falling off down the frame
    d = np.sqrt(((x - 540) / 900) ** 2 + ((y - 420) / 1250) ** 2)
    light = np.clip(1 - d, 0, 1) ** 1.6
    cloud = sum(a * smooth_noise(rng, W, H, c) for a, c in ((0.55, (3, 5)), (0.3, (7, 12)), (0.15, (16, 28))))
    tint = smooth_noise(rng, W, H, (2, 4))                   # where the navy leans violet
    vign = np.clip(1 - 0.55 * (((x - 540) / 760) ** 2 + ((y - 900) / 1250) ** 2), 0.25, 1)
    k = (0.30 + 0.70 * light) * (0.72 + 0.56 * cloud) * vign
    base = np.array([10, 15, 34], np.float32); lit = np.array([30, 42, 82], np.float32); violet = np.array([30, 24, 70], np.float32)
    top = lit * (1 - 0.45 * tint[..., None]) + violet * 0.45 * tint[..., None]
    img = base * 0.55 + (top - base * 0.55) * k[..., None]
    img += rng.normal(0, 1.6, (H, W, 1)).astype(np.float32)   # grain
    img = np.clip(img, 0, GROUND_VMAX)
    return Image.fromarray(img.astype(np.uint8), "RGB")


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "public/ground.jpg"
    im = ground(); im.save(out, quality=90, subsampling=0)
    a = np.asarray(im); print(f"{out}: max channel {a.max()}, mean {a.mean():.1f}")
