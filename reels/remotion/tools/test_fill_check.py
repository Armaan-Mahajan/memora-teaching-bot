"""Tests for fill_check.py. Run: cd reels/remotion/tools && python3 -m pytest test_fill_check.py -q"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import fill_check as fc  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))


def frame():
    im = Image.new('RGB', (1080, 1920), 'black'); return im, ImageDraw.Draw(im)


def save(im, d, name):
    p = os.path.join(d, name); im.save(p); return p


def test_dot_only_fails(tmp_path):
    im, d = frame(); d.ellipse((880, 845, 920, 885), fill='#60a5fa')
    assert fc.judge(fc.measure(save(im, tmp_path, 'a.jpg'))) is not None


def test_grid_and_ticks_only_fails(tmp_path):
    im, d = frame()
    for x in range(60, 1021, 100): d.line((x, 340, x, 1330), fill='#16161d', width=2)
    for y in range(340, 1331, 100): d.line((60, y, 1020, y), fill='#16161d', width=2)
    for k in range(7): d.rectangle((150 + 120 * k, 880, 180 + 120 * k, 910), fill='#52525b')
    assert fc.judge(fc.measure(save(im, tmp_path, 'a.jpg'))) is not None


def test_big_filled_subject_passes(tmp_path):
    im, d = frame(); d.pieslice((120, 415, 960, 1255), 180, 360, fill='#fbbf24')
    assert fc.judge(fc.measure(save(im, tmp_path, 'a.jpg'))) is None


def test_thin_wide_arc_fails(tmp_path):
    im, d = frame(); d.arc((240, 535, 840, 1135), 180, 360, fill='#fbbf24', width=5)
    m = fc.measure(save(im, tmp_path, 'a.jpg'))
    assert m['span_w'] > 0.55 and fc.judge(m) is not None


def test_text_outside_band_ignored(tmp_path):
    im, d = frame(); d.rectangle((100, 180, 980, 320), fill='white'); d.rectangle((200, 1370, 880, 1430), fill='white')
    assert fc.measure(save(im, tmp_path, 'a.jpg'))['area'] == 0


def run(d):
    return subprocess.run([sys.executable, os.path.join(HERE, 'fill_check.py'), str(d)], capture_output=True, text=True)


def test_no_frames_is_error(tmp_path):
    im, _ = frame(); save(im, tmp_path, '09-zz-end.jpg')
    r = run(tmp_path)
    assert r.returncode != 0 and 'no frames' in (r.stdout + r.stderr)


def test_end_card_skipped(tmp_path):
    im, d = frame(); d.pieslice((120, 415, 960, 1255), 180, 360, fill='#fbbf24'); save(im, tmp_path, '00-a.jpg')
    im2, _ = frame(); save(im2, tmp_path, '01-zz-end.jpg')
    assert run(tmp_path).returncode == 0


def test_cli_names_failing_frame(tmp_path):
    im, d = frame(); d.ellipse((880, 845, 920, 885), fill='#60a5fa'); save(im, tmp_path, '03-flip.jpg')
    r = run(tmp_path)
    assert r.returncode == 1 and '03-flip' in r.stdout


def test_grey_axis_does_not_set_span(tmp_path):
    # a full-width grey axis (#3f3f46) with grey ticks must not make a small compact subject look wide
    im, d = frame(); d.line((60, 960, 1020, 960), fill='#3f3f46', width=4)
    for k in range(7): d.rectangle((150 + 120 * k, 1000, 180 + 120 * k, 1030), fill='#52525b')
    d.rectangle((436, 760, 644, 968), fill='#fbbf24')
    assert fc.judge(fc.measure(save(im, tmp_path, 'a.jpg'))) is not None


def test_brand_blue_fill_counts(tmp_path):
    # C.blue (#3b82f6) at the kit's 45% Region fill over black: a big filled subject in the brand ink must pass
    im, d = frame(); d.pieslice((120, 415, 960, 1255), 180, 360, fill=(27, 59, 111))
    assert fc.judge(fc.measure(save(im, tmp_path, 'a.jpg'))) is None


def test_the_ground_is_not_a_subject():
    """the navy backdrop (public/ground.jpg, FORMAT.md "The look") never counts as drawn: an empty frame stays empty"""
    m = fc.measure(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'ground.jpg'))
    assert m['area'] < 0.005, m


def test_a_kit_fill_over_the_ground_counts():
    """a <Region> at 45% (blue) over the ground still counts"""
    from PIL import Image
    g = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'ground.jpg')).convert('RGB')
    blue = Image.new('RGB', g.size, (59, 130, 246)); im = Image.blend(g, blue, 0.45)
    p = os.path.join(tempfile.mkdtemp(), 'f.png'); im.save(p)
    assert fc.measure(p)["area"] > 0.95
