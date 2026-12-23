"""check_script.py: the hook, length, story and series rules (FORMAT.md "The hook", "Length", "Series").
Run: cd reels/remotion/tools && python3 -m pytest test_check_script.py -q"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))

FILL = ["Draw one triangle.", "Put a smaller one on each side.", "Now every edge has a bump.", "Do it again.",
        "The edge gets longer every time.", "Four thirds as long, each round.", "The area barely moves.",
        "It adds less and less.", "Count the bumps.", "Twelve, then forty-eight.", "Keep going."]


def lines(n_words, first, last, extra=()):
    """first line, filler lines, extra lines, last line: about n_words in all"""
    body, k = [], 0
    while len(" ".join([first, last, *extra, *body]).split()) < n_words:
        body.append(FILL[k % len(FILL)]); k += 1
    texts = [first, *body, *extra, last]
    return [{"id": f"l{i}", "text": t} for i, t in enumerate(texts)]


def base(**kw):   # topic hilbert-hotel: in no series
    s = {"slug": "koch-snowflake-9", "topic": "hilbert-hotel", "subject": "Math", "level": "both", "shape": "build-up",
         "kicker": "The Koch snowflake", "title": "This *edge* never ends", "subtitle": "and one tin of paint covers it",
         "reveal": "Infinite *edge*, finite area", "length": "short",
         "lines": lines(65, "This snowflake has an edge that never ends.", "So the edge never ends, and the paint runs out."),
         "thumbnail": {"line": "l1", "at": 0.9}}
    s.update(kw); return s


def run(tmp_path, s):
    d = tmp_path / s["slug"]; d.mkdir()
    (d / "script.json").write_text(json.dumps(s))
    r = subprocess.run([sys.executable, os.path.join(HERE, "check_script.py"), str(d)], capture_output=True, text=True)
    return r.returncode, r.stdout


def test_base_passes(tmp_path):
    rc, out = run(tmp_path, base())
    assert rc == 0, out


def test_title_must_be_a_claim(tmp_path):
    rc, out = run(tmp_path, base(title="Does this *edge* ever end?"))
    assert rc == 1 and "title" in out and "claim" in out


def test_line_one_must_be_a_claim(tmp_path):
    s = base(); s["lines"][0]["text"] = "Does this snowflake edge ever end?"
    rc, out = run(tmp_path, s)
    assert rc == 1 and "line 1" in out and "claim" in out


def test_last_line_calls_back_to_the_hook(tmp_path):
    s = base(); s["lines"][-1]["text"] = "Which is why fractals look the way they do."
    rc, out = run(tmp_path, s)
    assert rc == 1 and "callback" in out


def test_kicker_required(tmp_path):
    s = base(); del s["kicker"]
    rc, out = run(tmp_path, s)
    assert rc == 1 and "kicker" in out


def test_short_word_range(tmp_path):
    s = base(lines=lines(160, "This snowflake has an edge that never ends.", "So the edge never ends, and the paint runs out."))
    rc, out = run(tmp_path, s)
    assert rc == 1 and "55–80" in out


def long_script(**kw):
    s = base(length="long", lines=lines(190, "This snowflake has an edge that never ends.", "So the edge never ends, and the paint runs out.",
                                        extra=["Helge von Koch drew it in nineteen oh four.", "Britain's coastline does the same thing on a map."]))
    ids = [l["id"] for l in s["lines"]]
    s["story"] = {"example": ids[2], "history": ids[-3], "real_world": ids[-2]}
    s["sources"] = [{"line": ids[-3], "url": "https://example.org/koch"}, {"line": ids[-2], "url": "https://example.org/coast"}]
    s.update(kw); return s


def test_long_passes(tmp_path):
    rc, out = run(tmp_path, long_script())
    assert rc == 0, out


def test_long_word_range(tmp_path):
    rc, out = run(tmp_path, base(length="long"))
    assert rc == 1 and "150–260" in out


def test_long_needs_story_beats(tmp_path):
    s = long_script(); del s["story"]["real_world"]
    rc, out = run(tmp_path, s)
    assert rc == 1 and "real_world" in out


def test_story_lines_with_facts_need_a_source(tmp_path):
    s = long_script(); s["sources"] = s["sources"][:1]
    rc, out = run(tmp_path, s)
    assert rc == 1 and "source" in out


def test_series_follow_line(tmp_path):
    # a series part that isn't the last ends with a "next" line naming the next part and asking for the follow
    s = long_script(topic="koch-snowflake", series={"id": "infinity-drawn", "part": 1, "of": 3})
    s["lines"].append({"id": "next", "text": "Part two is a horn you can fill but never paint. Follow so you catch it."})
    rc, out = run(tmp_path, s)
    assert rc == 0, out


def test_series_needs_its_follow_line(tmp_path):
    rc, out = run(tmp_path, long_script(topic="koch-snowflake", series={"id": "infinity-drawn", "part": 1, "of": 3}))
    assert rc == 1 and '"next"' in out


def test_series_must_match_topics(tmp_path):
    s = long_script(topic="koch-snowflake", series={"id": "infinity-drawn", "part": 2, "of": 3})
    s["lines"].append({"id": "next", "text": "Part three is a stack of books. Follow so you catch it."})
    rc, out = run(tmp_path, s)
    assert rc == 1 and "topics.json" in out


def test_no_follow_line_outside_a_series(tmp_path):
    s = base(); s["lines"].append({"id": "next", "text": "Part two is next. Follow so you catch it."})
    rc, out = run(tmp_path, s)
    assert rc == 1 and "series" in out


def test_puzzle_asks_on_line_two(tmp_path):
    s = base(shape="puzzle"); s["lines"][1]["text"] = "How long is the edge after ten rounds?"
    rc, out = run(tmp_path, s)
    assert rc == 0, out


def test_a_series_topic_needs_its_series(tmp_path):
    rc, out = run(tmp_path, long_script(topic="koch-snowflake"))
    assert rc == 1 and "topics.json" in out


def test_old_short_length_is_now_too_long(tmp_path):
    # 100 words was a fine short script before 2026-12-19; shorts are now 25–40 s (Armaan: shorter content)
    s = base(lines=lines(100, "This snowflake has an edge that never ends.", "So the edge never ends, and the paint runs out."))
    rc, out = run(tmp_path, s)
    assert rc == 1 and "55–80" in out


# ── the carousel ends on the answer (FORMAT.md "Formats from the same code") ─────────────────────────────────────────
def carousel(*ids): return [{"line": i, "at": 0.95} for i in ids]


def test_a_carousel_ends_on_the_payoff_line(tmp_path):
    s = base(); last = s["lines"][-1]["id"]
    s["carousel"] = carousel("l1", "l2", "l3", "l4", "l5")
    rc, out = run(tmp_path, s)
    assert rc == 1 and f"payoff line '{last}'" in out and "'l5'" in out
    s["slug"] = "koch-snowflake-8"; s["carousel"] = carousel("l1", "l2", "l3", "l4", last)
    rc, out = run(tmp_path, s)
    assert rc == 0, out


def test_in_a_series_part_the_payoff_is_the_line_before_next(tmp_path):
    """The "next" line asks for the follow; it isn't a slide to save."""
    s = json.load(open(os.path.join(HERE, "..", "src", "reels", "koch-snowflake", "script.json")))
    assert [l["id"] for l in s["lines"]][-2:] == ["payoff", "next"]
    s["slug"] = "koch-snowflake-7"; s["topic"] = "koch-snowflake"
    s["carousel"] = carousel("triangle", "bumps", "fifty", "area-sum", "payoff")
    assert "carousel" not in run(tmp_path, s)[1]


def test_a_post_without_a_carousel_is_fine(tmp_path):
    assert run(tmp_path, base())[0] == 0


def test_the_reference_reels_follow_the_rule():
    """The bot copies these."""
    for r in ("brachistochrone", "koch-snowflake", "mobius-one-side", "times-i"):
        out = subprocess.run([sys.executable, os.path.join(HERE, "check_script.py"), os.path.join(HERE, "..", "src", "reels", r)],
                             capture_output=True, text=True).stdout
        assert "carousel" not in out, f"{r}: {out}"
