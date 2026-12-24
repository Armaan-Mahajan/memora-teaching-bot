"""history.py assign: topics Armaan picked from the weekly topic research (memora-improvement-bot) go first, one a day.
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


def test_a_picked_topic_goes_first_and_keeps_the_subject_balance(tmp_path):
    # last in the file, the other visual and the other tier: it goes first because it was picked
    a = assign(tmp_path, plain() + [topic("new-one", "Physics", ago(1), tier="curriculum")])
    assert [x["slug"] for x in a if x.get("research")] == ["new-one"] and {x["subject"] for x in a} == {"Math", "Physics"}
    assert a[[x["slug"] for x in a].index("new-one")]["research"] == ago(1)


def test_at_most_one_a_day(tmp_path):
    picked = [topic(f"new-{i}", s, ago(1)) for i, s in enumerate(["Math", "Physics", "Math", "Physics"])]
    for n in (2, 4): assert sum(1 for x in assign(tmp_path, plain() + picked, n=n) if x["slug"].startswith("new-")) == 1


def test_the_rest_follow_on_the_next_days(tmp_path):
    topics = plain() + [topic(f"new-{i}", s, ago(1)) for i, s in enumerate(["Math", "Math", "Physics"])]
    posts, used = [], []
    for k in range(3):
        for x in assign(tmp_path, topics, posts, date=SHORT + dt.timedelta(days=k)):
            if x.get("research"): used.append(x["slug"])
            posts.append(post(x["slug"], x["subject"], -k))
    assert sorted(used) == ["new-0", "new-1", "new-2"]


def test_once_used_it_is_an_ordinary_topic(tmp_path):
    # sent and turned down a month ago, after it was picked: free again, but no longer first
    a = assign(tmp_path, plain() + [topic("new-one", "Math", ago(40))], [post("new-one", "Math", 30, "rejected")])
    assert "new-one" not in {x["slug"] for x in a} and not any(x.get("research") for x in a)


def test_an_old_topic_picked_again_goes_first(tmp_path):
    a = assign(tmp_path, plain() + [topic("old-one", "Math", ago(1))], [post("old-one", "Math", 30, "rejected")])
    assert "old-one" in {x["slug"] for x in a}


def test_a_picked_topic_never_repeats_a_posted_one(tmp_path):
    a = assign(tmp_path, plain() + [topic("posted", "Math", ago(1))], [post("posted", "Math", 60)])
    assert "posted" not in {x["slug"] for x in a}


def test_on_a_long_day_the_other_post_is_the_long_one(tmp_path):
    """only Shorts up to 45 s are compared (memora-improvement-bot), so a picked topic is made short, famous or not"""
    for famous in (False, True):
        a = assign(tmp_path, plain() + [topic("new-one", "Math", ago(1, LONG), famous=famous), topic("p-famous", "Physics", famous=True, visual="3d")], date=LONG)
        assert {x["slug"]: x["length"] for x in a} == {"new-one": "short", "p-famous": "long"}


def test_a_due_series_part_keeps_its_place(tmp_path):
    parts = [topic(f"inf-{k}", "Math", famous=True, series=("inf", k, 3)) for k in (1, 2, 3)]
    a = assign(tmp_path, plain() + parts + [topic("new-one", "Physics", ago(1))], [post("inf-1", "Math", 5)])
    assert [x["slug"] for x in a] == ["inf-2", "new-one"] and [x["length"] for x in a] == ["long", "short"]


def test_a_mark_that_is_not_a_date_is_ignored(tmp_path):
    a = assign(tmp_path, plain() + [topic("odd", "Math", "soon"), topic("odder", "Physics", 7)])
    assert len(a) == 2 and not any(x.get("research") for x in a)
