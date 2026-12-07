"""register_reels.py: the 3D moment is an optional export. Run: cd reels/remotion/tools && python3 -m pytest test_register.py -q"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import register_reels as rr  # noqa: E402


def reel(root, slug, src):
    os.makedirs(os.path.join(root, slug)); open(os.path.join(root, slug, 'Reel.tsx'), 'w').write(src)


def test_moment_export_optional(tmp_path):
    reel(tmp_path, 'a-flat', 'export const Reel = 1; export const MOMENT = { at: 1, dur: 2 };')
    reel(tmp_path, 'b-old', 'export const Reel = 1;')
    src, _ = rr.index_source(str(tmp_path))
    assert "MOMENT as M0 } from './a-flat/Reel'" in src
    assert 'MOMENT as M1' not in src
    assert "slug: 'a-flat', Component: C0, duration: D0, endAt: E0, revealAt: R0, moment: M0" in src
    assert "slug: 'b-old', Component: C1, duration: D1, endAt: E1, revealAt: R1, moment: null" in src
