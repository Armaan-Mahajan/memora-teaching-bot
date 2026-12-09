"""history.py assign: the 60/40 split between 3D and 2D topics (docs/superpowers/specs/2026-12-07-3d-share-design.md).
Run: cd reels/remotion/tools && python3 -m pytest test_history_visual.py -q"""
import datetime as dt, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TODAY = dt.date(2026, 12, 7)


def topic(slug, subject, visual, tier="hook"):
    return {"slug": slug, "subject": subject, "tier": tier, "level": "both", "visual": visual, "formats": ["reel"],
            "topic": slug, "claim": "c"}


def pool(m3=8, p3=8, m2=7, p2=7, p2_visual="sim"):
    # 2D first, so a 3D pick is the rule's doing, not topics.json order
    return ([topic(f"m2-{i}", "Math", "2d") for i in range(m2)] + [topic(f"p2-{i}", "Physics", p2_visual) for i in range(p2)] +
            [topic(f"m3-{i}", "Math", "3d") for i in range(m3)] + [topic(f"p3-{i}", "Physics", "3d") for i in range(p3)])


def old_post(slug, subject, k):
    """a post long ago (not blocking its topic), k days before the others so the order is fixed"""
    d = (TODAY - dt.timedelta(days=400 + k)).isoformat()
    return {"run_date": d, "slug": slug, "topic_slug": slug, "subject": subject, "tier": "hook", "status": "rejected",
            "created_at": d + "T00:00:00Z"}


def assign(tmp, topics, posts, date=TODAY, n=1):
    tp, pp = tmp / "topics.json", tmp / "posts.json"
    tp.write_text(json.dumps({"topics": topics})); pp.write_text(json.dumps(posts))
    r = subprocess.run([sys.executable, os.path.join(HERE, "history.py"), "assign", "--posts", str(pp), "--topics", str(tp),
                        "--date", date.isoformat(), "--n", str(n)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)["assignments"]


def history(visuals):
    """posts, most recent first, whose topics have these visuals (alternating subjects)"""
    out, used = [], {"3d": 0, "2d": 0}
    for k, v in enumerate(visuals):
        subj = ("Math", "Physics")[k % 2]; key = "3d" if v == "3d" else "2d"
        slug = f"{'m' if subj == 'Math' else 'p'}{'3' if key == '3d' else '2'}-{used[key] % 7}"; used[key] += 1
        out.append(old_post(slug, subj, k))
    return out


def test_empty_history_picks_3d(tmp_path):
    assert assign(tmp_path, pool(), [])[0]["visual"] == "3d"


def test_six_of_ten_3d_picks_2d(tmp_path):
    # the last nine hold six 3D posts: a seventh would make 7 in 10
    assert assign(tmp_path, pool(), history(["3d"] * 6 + ["2d"] * 4))[0]["visual"] != "3d"


def test_five_of_ten_3d_picks_3d(tmp_path):
    assert assign(tmp_path, pool(), history(["3d"] * 5 + ["2d"] * 5))[0]["visual"] == "3d"


def test_no_free_3d_falls_back(tmp_path):
    a = assign(tmp_path, pool(m3=0, p3=0), [])
    assert len(a) == 1 and a[0]["visual"] != "3d"


def test_subject_outranks_visual(tmp_path):
    # Physics is due (Math was used more recently) but only Math has 3D topics: still a Physics post
    posts = [old_post("m2-0", "Math", 0)]
    a = assign(tmp_path, pool(p3=0), posts)
    assert a[0]["subject"] == "Physics"


def test_sim_counts_as_2d(tmp_path):
    # six of the last nine are 3D; the "sim" posts must not count as 3D, so 2D is due
    hist = history(["3d"] * 6 + ["2d"] * 4)
    assert assign(tmp_path, pool(p2_visual="sim"), hist)[0]["visual"] in ("2d", "sim")


def test_second_pick_counts_first(tmp_path):
    # empty history: first pick 3D, second 2D (two 3D of two would be 100%)
    a = assign(tmp_path, pool(), [], n=2)
    assert [x["visual"] == "3d" for x in a] == [True, False]


def test_twenty_runs_give_sixty_percent(tmp_path):
    topics, posts, picks = pool(), [], []
    for k in range(20):                       # one post every two days, each fed back as a sent post
        day = TODAY + dt.timedelta(days=2 * k)
        a = assign(tmp_path, topics, posts, date=day)[0]
        picks.append(a["visual"] == "3d")
        posts.insert(0, {"run_date": day.isoformat(), "slug": a["slug"], "topic_slug": a["slug"], "subject": a["subject"],
                         "tier": a["tier"], "status": "sent", "created_at": day.isoformat() + "T12:00:00Z"})
    assert sum(picks) == 12, picks


def test_a_run_makes_four_posts_with_four_shapes(tmp_path):
    """Armaan, 2026-12-09: 4 posts per run (alternate days). Without --n, assign gives 4, each its own shape."""
    tp, pp = tmp_path / "topics.json", tmp_path / "posts.json"
    tp.write_text(json.dumps({"topics": pool()})); pp.write_text("[]")
    r = subprocess.run([sys.executable, os.path.join(HERE, "history.py"), "assign", "--posts", str(pp), "--topics", str(tp),
                        "--date", TODAY.isoformat()], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    a = json.loads(r.stdout)["assignments"]
    assert len(a) == 4 and len({x["shape"] for x in a}) == 4
    assert [x["subject"] for x in a].count("Math") == 2
