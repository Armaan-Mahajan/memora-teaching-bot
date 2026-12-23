"""history.py assign: long posts, famous topics and series (FORMAT.md "Length", "Series"; Armaan, 2026-12-10).
Run: cd reels/remotion/tools && python3 -m pytest test_history_story.py -q"""
import datetime as dt, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TODAY = dt.date(2026, 12, 10)


def topic(slug, subject, famous=False, series=None, visual="2d", tier="hook"):
    t = {"slug": slug, "subject": subject, "tier": tier, "level": "both", "visual": visual, "formats": ["reel"],
         "topic": slug, "claim": "c"}
    if famous: t["famous"] = True
    if series: t["series"] = {"id": series[0], "name": series[0].title(), "part": series[1], "of": series[2]}
    return t


def post(slug, subject, status, days_ago):
    d = (TODAY - dt.timedelta(days=days_ago)).isoformat()
    return {"run_date": d, "slug": slug, "topic_slug": slug, "subject": subject, "tier": "hook", "status": status,
            "created_at": d + "T12:00:00Z"}


def plain(n=6):
    return [topic(f"m-{i}", "Math") for i in range(n)] + [topic(f"p-{i}", "Physics") for i in range(n)]


ODD = TODAY + dt.timedelta(days=1)   # TODAY's ordinal is even: a long day (Armaan, 2026-12-19: one long every other day)


def assign(tmp, topics, posts, n=4, date=TODAY):
    tp, pp = tmp / "topics.json", tmp / "posts.json"
    tp.write_text(json.dumps({"topics": topics})); pp.write_text(json.dumps(posts))
    r = subprocess.run([sys.executable, os.path.join(HERE, "history.py"), "assign", "--posts", str(pp), "--topics", str(tp),
                        "--date", date.isoformat()] + ([] if n is None else ["--n", str(n)]), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)["assignments"]


def test_one_long_on_a_long_day(tmp_path):
    a = assign(tmp_path, plain(), [], n=2)
    assert len(a) == 2 and [x["length"] for x in a].count("long") == 1


def test_no_long_on_an_off_day(tmp_path):
    assert all(x["length"] == "short" for x in assign(tmp_path, plain(), [], n=2, date=ODD))


def test_the_long_slot_goes_to_a_famous_topic(tmp_path):
    a = assign(tmp_path, plain() + [topic("m-famous", "Math", famous=True)], [], n=2)
    assert {x["slug"] for x in a if x["length"] == "long"} == {"m-famous"}


def test_never_more_than_one_long(tmp_path):
    assert [x["length"] for x in assign(tmp_path, plain(), [], n=4)].count("long") == 1


def test_default_is_two_posts(tmp_path):
    assert len(assign(tmp_path, plain(), [], n=None)) == 2


def series(sid="inf", subject="Math"):
    return [topic(f"{sid}-{k}", subject, famous=True, series=(sid, k, 3)) for k in (1, 2, 3)]


def test_part_two_waits_for_part_one(tmp_path):
    # part 2 first in topics.json order, part 1 never made: part 2 can't be picked
    s = series()
    a = assign(tmp_path, [s[1], s[2]] + plain(), [])
    assert not {x["slug"] for x in a} & {"inf-2", "inf-3"}


def test_part_two_waits_while_part_one_is_only_sent(tmp_path):
    s = series()
    a = assign(tmp_path, s + plain(), [post("inf-1", "Math", "sent", 2)])
    assert "inf-2" not in {x["slug"] for x in a}


def test_part_two_comes_once_part_one_is_approved(tmp_path):
    s = series(subject="Math")
    a = assign(tmp_path, plain() + s, [post("inf-1", "Math", "approved", 2), post("p-0", "Physics", "approved", 2)])
    first = a[0]
    assert first["slug"] == "inf-2" and first["length"] == "long" and first["series"]["part"] == 2
    assert sum(x["slug"].startswith("inf-") for x in a) == 1          # one part per run


def test_one_series_at_a_time(tmp_path):
    # series inf is under way (part 1 approved, part 2 due); series fall must not start alongside it
    a = assign(tmp_path, series("inf") + series("fall", "Physics") + plain(),
               [post("inf-1", "Math", "approved", 2)])
    assert "fall-1" not in {x["slug"] for x in a}


def test_a_finished_series_frees_the_slot(tmp_path):
    posts = [post(f"inf-{k}", "Math", "approved", 60 - 2 * k) for k in (1, 2, 3)]
    a = assign(tmp_path, series("inf") + series("fall", "Physics") + plain(), posts)
    assert "fall-1" in {x["slug"] for x in a}


def test_check_holds_the_length(tmp_path):
    a = assign(tmp_path, plain(), [])
    (tmp_path / "assignment.json").write_text(json.dumps({"assignments": a}))
    e = next(x for x in a if x["length"] == "long")
    d = tmp_path / (e["slug"] + "-2"); d.mkdir()          # a new folder (a pilot used as is keeps its own shape)
    (d / "script.json").write_text(json.dumps({"slug": e["slug"] + "-2", "topic": e["slug"], "title": "t", "shape": e["shape"], "length": "short",
                                               "lines": [{"id": "a", "text": "Words."}]}))
    (tmp_path / "posts.json").write_text("[]")
    r = subprocess.run([sys.executable, os.path.join(HERE, "history.py"), "check", str(d), "--posts", str(tmp_path / "posts.json"),
                        "--assignment", str(tmp_path / "assignment.json")], capture_output=True, text=True)
    assert r.returncode == 1 and "long" in r.stdout


def test_a_due_series_part_is_long_even_on_an_off_day(tmp_path):
    s = series(subject="Math")
    a = assign(tmp_path, plain() + s, [post("inf-1", "Math", "approved", 2), post("p-0", "Physics", "approved", 2)], n=2, date=ODD)
    assert next(x for x in a if x["slug"] == "inf-2")["length"] == "long"
    assert [x["length"] for x in a].count("long") == 1


# ── prev-part: the series part before this one, for YouTube's related video (2026-12-19) ──────────────────────────
def prev_part(slug, *extra):
    return subprocess.run([sys.executable, os.path.join(HERE, "history.py"), "prev-part", slug, *extra],
                          capture_output=True, text=True)


def test_prev_part_names_the_previous_topic():
    p = prev_part("gabriels-horn")
    assert p.returncode == 0 and p.stdout.strip() == "koch-snowflake"
    assert prev_part("block-overhang").stdout.strip() == "gabriels-horn"


def test_prev_part_is_empty_for_part_one_and_non_series(tmp_path):
    p = prev_part("koch-snowflake")
    assert p.returncode == 0 and p.stdout == ""
    f = tmp_path / "topics.json"
    f.write_text(json.dumps([topic("m-0", "Math")]))
    p = prev_part("m-0", "--topics", str(f))
    assert p.returncode == 0 and p.stdout == ""


def test_prev_part_refuses_an_unknown_topic():
    assert prev_part("no-such-topic").returncode == 2


def test_steering_names_are_the_shapes_in_use():
    """memora-improvement-bot steers exactly the names in steering.json, so a renamed shape is renamed there too."""
    sys.path.insert(0, HERE)
    from history import SHAPES
    w = json.load(open(os.path.join(HERE, "..", "..", "..", "steering.json")))["weights"]
    assert {d: list(v) for d, v in w.items()} == {"shape": SHAPES}
