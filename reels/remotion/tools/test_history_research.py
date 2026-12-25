"""history.py assign: topics memora-improvement-bot adds from popular videos are the next ones made (Armaan, 2026-12-25).
Run: cd reels/remotion/tools && python3 -m pytest test_history_research.py -q"""
import datetime as dt, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TODAY = dt.date(2026, 12, 28)          # an even ordinal is a long day (history.py long_day); see LONG below
LONG = TODAY if TODAY.toordinal() % 2 == 0 else TODAY + dt.timedelta(days=1)
SHORT = LONG + dt.timedelta(days=1)


def topic(slug, subject, research=None, famous=False, series=None, visual="2d", tier="hook"):
    t = {"slug": slug, "subject": subject, "tier": tier, "level": "both", "visual": visual, "formats": ["reel"], "topic": slug, "claim": "c"}
    if research: t["research"] = research
    if famous: t["famous"] = True
    if series: t["series"] = {"id": series[0], "name": series[0], "part": series[1], "of": series[2]}
    return t


def plain(n=6):
    return [topic(f"m-{i}", "Math", visual="3d") for i in range(n)] + [topic(f"p-{i}", "Physics", visual="3d") for i in range(n)]


def post(slug, subject, days_ago, status="approved", today=SHORT):
    d = (today - dt.timedelta(days=days_ago)).isoformat()
    return {"run_date": d, "slug": slug, "topic_slug": slug, "subject": subject, "tier": "hook", "status": status, "created_at": d + "T12:00:00Z"}


def ago(n, today=SHORT): return (today - dt.timedelta(days=n)).isoformat()


def assign(tmp, topics, posts=(), n=2, date=SHORT):
    tp, pp = tmp / "topics.json", tmp / "posts.json"
    tp.write_text(json.dumps({"topics": topics})); pp.write_text(json.dumps(list(posts)))
    r = subprocess.run([sys.executable, os.path.join(HERE, "history.py"), "assign", "--posts", str(pp), "--topics", str(tp),
                        "--date", date.isoformat(), "--n", str(n)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)["assignments"]


def test_a_new_topic_goes_first_and_the_rest_make_up_the_balance(tmp_path):
    # last in the file, the other visual and the other tier, and the subject that was used last: it goes first because it's new
    for subject, last in (("Math", "Math"), ("Physics", "Physics"), ("Math", "Physics"), ("Physics", "Math")):
        for n in (2, 4):
            a = assign(tmp_path, plain() + [topic("new-one", subject, ago(1), tier="curriculum")], [post("x", last, 1)], n=n)
            assert a[0]["slug"] == "new-one" and [x.get("research") for x in a] == [ago(1)] + [None] * (n - 1)
            assert all(x["subject"] != y["subject"] for x, y in zip(a, a[1:]))


def test_new_topics_take_every_post_until_they_are_used(tmp_path):
    """Armaan, 2026-12-25: added topics are the next ones, replacing whatever was due"""
    topics = plain() + [topic(f"new-{i}", s, ago(1)) for i, s in enumerate(["Math", "Math", "Physics"])]
    posts, days = [], []
    for k in range(3):
        a = assign(tmp_path, topics, posts, date=SHORT + dt.timedelta(days=k))
        days.append([x["slug"] for x in a if x.get("research")]); posts += [post(x["slug"], x["subject"], -k) for x in a]
    assert days == [["new-0", "new-2"], ["new-1"], []] or days == [["new-2", "new-0"], ["new-1"], []]


def test_two_of_one_subject_both_go_next(tmp_path):
    a = assign(tmp_path, plain() + [topic("new-0", "Math", ago(1)), topic("new-1", "Math", ago(1))])
    assert [x["slug"] for x in a] == ["new-0", "new-1"]


def test_a_newer_batch_goes_before_an_older_one(tmp_path):
    topics = plain() + [topic("older", "Physics", ago(8)), topic("newer-0", "Math", ago(1)), topic("newer-1", "Math", ago(1))]
    a = assign(tmp_path, topics); assert [x["slug"] for x in a] == ["newer-0", "newer-1"]
    b = assign(tmp_path, topics, [post(x["slug"], x["subject"], 0) for x in a], date=SHORT + dt.timedelta(days=1)); assert b[0]["slug"] == "older"


def test_once_used_it_is_an_ordinary_topic(tmp_path):
    # sent and turned down a month ago, after it was added: free again, but no longer first
    a = assign(tmp_path, plain() + [topic("new-one", "Math", ago(40))], [post("new-one", "Math", 30, "rejected")])
    assert "new-one" not in {x["slug"] for x in a} and not any(x.get("research") for x in a)


def test_an_old_topic_added_again_goes_first(tmp_path):
    a = assign(tmp_path, plain() + [topic("old-one", "Math", ago(1))], [post("old-one", "Math", 30, "rejected")])
    assert "old-one" in {x["slug"] for x in a}


def test_a_new_topic_never_repeats_a_posted_one(tmp_path):
    a = assign(tmp_path, plain() + [topic("posted", "Math", ago(1))], [post("posted", "Math", 60)])
    assert "posted" not in {x["slug"] for x in a}


def test_on_a_long_day_the_other_post_is_the_long_one(tmp_path):
    """only Shorts up to 45 s are compared (memora-improvement-bot), so a new topic is made short, famous or not"""
    for famous in (False, True):
        a = assign(tmp_path, plain() + [topic("new-one", "Math", ago(1, LONG), famous=famous), topic("p-famous", "Physics", famous=True, visual="3d")], date=LONG)
        assert {x["slug"]: x["length"] for x in a} == {"new-one": "short", "p-famous": "long"}


def test_a_day_of_only_new_topics_has_no_long_post(tmp_path):
    new = [topic("new-0", "Math", ago(1, LONG), famous=True), topic("new-1", "Physics", ago(1, LONG))]
    assert [x["length"] for x in assign(tmp_path, plain() + new, date=LONG)] == ["short", "short"]


def test_a_due_series_part_comes_right_after_the_new_topics(tmp_path):
    parts = [topic(f"inf-{k}", "Math", famous=True, series=("inf", k, 3)) for k in (1, 2, 3)]; new = [topic("new-0", "Physics", ago(1)), topic("new-1", "Math", ago(1))]
    for k, want in ((1, [("new-0", "short"), ("inf-2", "long")]), (2, [("new-0", "short"), ("new-1", "short")])):
        a = assign(tmp_path, plain() + parts + new[:k], [post("inf-1", "Math", 5)])
        assert sorted((x["slug"], x["length"]) for x in a) == sorted(want)
    b = assign(tmp_path, plain() + parts + new, [post("inf-1", "Math", 5)] + [post(x["slug"], x["subject"], 0) for x in a], date=SHORT + dt.timedelta(days=1))
    assert b[0]["slug"] == "inf-2"


def test_a_mark_that_is_not_a_date_is_ignored(tmp_path):
    a = assign(tmp_path, plain() + [topic("odd", "Math", "soon"), topic("odder", "Physics", 7)])
    assert len(a) == 2 and not any(x.get("research") for x in a)
