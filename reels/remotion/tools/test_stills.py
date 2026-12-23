"""still_clashes.mjs: which planned stills would land on the wrong moment, before anything is rendered.
Run: cd reels/remotion/tools && python3 -m pytest test_stills.py -q"""
import json, os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
# three lines, 2 s each; the title changes to the answer 0.5 s into the last one; the end card fades in from 7 s
VO = {"lines": [{"id": "a", "at": 0, "dur": 2}, {"id": "b", "at": 2, "dur": 2}, {"id": "payoff", "at": 4, "dur": 2}]}
WINDOWS = [{"kind": "title", "from": 4.45, "to": 4.9}, {"kind": "end", "from": 7, "to": 8.3}]


def clashes(script, windows=WINDOWS):
    js = ("import { clashes } from './still_clashes.mjs'; const [s, v, w] = JSON.parse(process.argv[1]); "
          "console.log(JSON.stringify(clashes(s, v, w, 10)))")
    r = subprocess.run(["node", "--input-type=module", "-e", js, json.dumps([script, VO, windows])], capture_output=True, text=True, cwd=HERE)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def deck(last): return {"carousel": [{"line": "a", "at": 0.9}, {"line": "b", "at": 0.9}, last]}


def test_a_carousel_that_ends_under_the_answer_is_fine():
    assert clashes(deck({"line": "payoff", "at": 0.95})) == []


def test_a_last_slide_before_the_answer_is_told_where_to_go():
    out = clashes(deck({"line": "payoff", "at": 0.1}))
    assert len(out) == 1 and 'slide 3 (line "payoff")' in out[0] and "4.20 s" in out[0] and "answer" in out[0]
    assert '"at": 0.46 to 1' in out[0]                                        # 4.9 s … the end of the line


MOMENT = {"kind": "moment", "from": 5.4, "to": 6.6}


def test_a_last_slide_in_the_3d_moment_is_told_the_clean_stretches():
    """The moment usually sits on the payoff line: between it and the title change, or after it, there's a clean frame."""
    out = clashes(deck({"line": "payoff", "at": 0.95}), [*WINDOWS, MOMENT])
    assert len(out) == 1 and "3D moment" in out[0]
    assert '"at": 0.46 to 0.69' in out[0] and '"at": 1, "plus": 0.62 to 0.98' in out[0]


def test_a_clean_stretch_it_names_really_is_clean():
    w = [*WINDOWS, MOMENT]
    for s in ({"at": 0.46}, {"at": 0.69}, {"at": 1, "plus": 0.62}, {"at": 1, "plus": 0.98}):
        assert clashes(deck({"line": "payoff", **s}), w) == [], s


def test_no_clean_frame_under_the_answer_means_moving_the_moment():
    out = clashes(deck({"line": "payoff", "at": 0.95}), [*WINDOWS, {"kind": "moment", "from": 4.8, "to": 7.0}])
    assert len(out) == 1 and "MOMENT" in out[0] and "later" in out[0] and "Reel.tsx" in out[0]


def test_only_the_last_slide_has_to_show_the_answer():
    assert not any("slide 1" in c or "slide 2" in c for c in clashes(deck({"line": "payoff", "at": 0.1})))


def test_a_still_on_the_title_change_is_reported_once():
    out = clashes(deck({"line": "payoff", "at": 0.3}))
    assert len(out) == 1 and "the title changing to the answer" in out[0]


def test_a_still_on_the_end_card_fade_is_still_caught():
    out = clashes({"image": {"line": "payoff", "at": 1, "plus": 1.5}})
    assert len(out) == 1 and "image" in out[0] and "end card" in out[0]


def test_a_title_that_never_changes_asks_for_nothing():
    assert clashes(deck({"line": "payoff", "at": 0.1}), [WINDOWS[1]]) == []


def test_stills_uses_it():
    src = open(os.path.join(HERE, "stills.mjs")).read()
    assert "from './still_clashes.mjs'" in src and "clashes(script, vo, windows" in src
