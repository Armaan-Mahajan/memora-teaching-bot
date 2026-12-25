#!/usr/bin/env python3
"""Teaching-post history: what's been made and posted, so topics and angles don't repeat.

Like the outreach bot's history scripts, this never talks to Supabase itself. The routine runs one SELECT with its
Supabase connector, saves the rows as a JSON array, and passes the file in (schema: supabase/teaching_posts.sql;
an empty table is []):

  posts.json   select run_date, slug, topic_slug, subject, level, tier, title, vo_text, status, created_at
               from teaching_posts order by created_at desc limit 400;

Subcommands:
  assign   today's topics (deterministic; don't override it)
             history.py assign --posts posts.json --topics ../../topics.json --date 2026-12-04 [--n 4]
  check    a written script against earlier posts; exit 1 if it repeats one
             history.py check <reel_dir> --posts posts.json [--assignment assignment.json]   (also: the script's shape)

Rules (why each exists):
  - A topic posted (status 'approved') in the last 180 days, or sent for review in the last 21, is skipped.
  - Never-used topics first, then least recently used, then topics.json order.
  - Subjects alternate Math / Physics across the day's picks, starting with whichever was used less recently, so the
    account reads as both.
  - Tiers alternate hook / curriculum the same way: a feed of only paradoxes, or only syllabus, both get old.
  - 3D / 2D split (Armaan, 2026-12-07): about 60% of posts are visual "3d" topics ("2d" and "sim" count as 2D). Each pick
    looks at the last WINDOW − 1 posts plus today's earlier picks and takes 3D while that keeps 3D at or under 60% of the
    window, so any 10 posts in a row hold 6 3D ones, whatever the cadence. Subject outranks it, it outranks tier; with no
    free topic of the wanted kind the pick falls back rather than skipping the post (the next picks make up for it).
  - Topics from popular videos (topics.json "research": the day memora-improvement-bot's weekly run added it) are the next
    ones made (Armaan, 2026-12-25): they take every post until each has been used once, the newest batch first, in place of
    whatever was due, a series part included. Only the no-repeat windows still hold; the picks after them bring the balances
    back. They're made short, famous or not, because only Shorts up to 45 s are compared and these are there to be compared:
    a day with nothing else has no long post.
  - Shapes rotate by date (SHAPES order, FORMAT.md "Shapes"): each post gets a "shape" and a fallback "shape_alt", never
    the same as another post's today, so the feed doesn't settle into one arc. `check --assignment` holds the script to them.
  - Steering (steering.json at the repo root, written weekly by memora-improvement-bot from how posted reels performed):
    a weight per shape, 1 = neutral, clamped to 0.5–2. The rotation is a cycle with each shape in it about 4 × weight
    times, spread evenly, so a shape weighted 2 comes round about twice as often and none ever drops out. With no file,
    or every weight 1, the cycle is exactly SHAPES order and the picks are the same as plain rotation.
  - Feedback (feedback.md at the repo root, same bot, 20 lines at most): adjustments to script writing and scene making,
    measured on earlier posts. The assignment carries them as "feedback"; read them before writing (RUNBOOK.md).
  - A script fails `check` if its title matches an earlier title (normalised) or its voiceover shares ≥ 60% of its
    word set with an earlier post's (Jaccard): a different angle on a topic is fine, the same video twice is not.
"""
import argparse, datetime as dt, json, math, os, re, sys

POSTED_DAYS, SENT_DAYS = 180, 21
SHAPES = ["puzzle", "build-up", "wrong-guess", "picture-first", "backwards"]   # FORMAT.md "Shapes"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
STEERING, FEEDBACK = os.path.join(ROOT, "steering.json"), os.path.join(ROOT, "feedback.md")
W_MIN, W_MAX = 0.5, 2.0
TARGET_3D, WINDOW = 0.6, 10

def want_3d(recent):
    """recent: is-3D flags of the latest posts, newest first (today's earlier picks included). True when one more 3D
    post keeps 3D at or under TARGET_3D of the window it completes."""
    r = recent[:WINDOW - 1]
    return sum(r) + 1 <= math.floor(TARGET_3D * (len(r) + 1) + 0.5)

def steering_weights(dim, names, path=STEERING):
    """{name: weight} for one dimension of steering.json; missing, unreadable or odd values are 1, the rest clamped."""
    try: raw = (json.load(open(path)).get("weights") or {}).get(dim) or {}
    except (OSError, ValueError, AttributeError): raw = {}
    out = {}
    for n in names:
        try: w = float(raw.get(n, 1))
        except (TypeError, ValueError): w = 1.0
        out[n] = min(W_MAX, max(W_MIN, w)) if w == w else 1.0
    return out

def shape_cycle(w):
    """Smooth weighted round-robin: each shape round(4 × weight) times, spread evenly; all weights 1 gives SHAPES × 4."""
    count = {s: max(1, round(4 * w[s])) for s in SHAPES}; total = sum(count.values()); cur = dict.fromkeys(SHAPES, 0); out = []
    for _ in range(total):
        for s in SHAPES: cur[s] += count[s]
        best = max(SHAPES, key=lambda s: (cur[s], -SHAPES.index(s))); cur[best] -= total; out.append(best)
    return out

def feedback_lines(path=FEEDBACK):
    try: return [l.rstrip() for l in open(path, encoding="utf-8") if l.strip() and not l.lstrip().startswith("#")]
    except OSError: return []

def day(s): return dt.date.fromisoformat(str(s)[:10])

def research_day(t):
    """the day memora-improvement-bot added this topic from popular videos ("research" in topics.json), or None"""
    try: return day(t["research"])
    except (KeyError, TypeError, ValueError): return None

def long_day(d):
    """dates with an even ordinal get today's long post (one every other day with daily runs)"""
    return d.toordinal() % 2 == 0


def assign(a):
    topics = json.load(open(a.topics))["topics"]; posts = json.load(open(a.posts)); today = day(a.date)
    last = {}
    for r in posts:
        k = r.get("topic_slug"); d = day(r.get("run_date") or r["created_at"])
        if not k: continue
        last.setdefault(k, []).append((d, r.get("status")))
    def blocked(t):
        for d, st in last.get(t["slug"], []):
            age = (today - d).days
            if st == "approved" and age < POSTED_DAYS: return True
            if age < SENT_DAYS: return True
        return False
    def recency(t): return max((d for d, _ in last.get(t["slug"], [])), default=dt.date.min)
    def up_next(t):   # added from popular videos, and not used since
        d = research_day(t)
        return d is not None and not any(used >= d for used, _ in last.get(t["slug"], []))
    approved = {r.get("topic_slug") for r in posts if r.get("status") == "approved"}
    started = {r.get("topic_slug") for r in posts}
    series = {}                                                  # series id → {part: topic}
    for t in topics:
        if t.get("series"): series.setdefault(t["series"]["id"], {})[t["series"]["part"]] = t
    def unfinished(sid):     # under way: some part made, not every part approved
        parts = series[sid].values()
        return any(t["slug"] in started for t in parts) and not all(t["slug"] in approved for t in parts)
    busy = {sid for sid in series if unfinished(sid)}
    def series_ok(t):
        """part n waits for part n−1 to be approved; a series' first part waits while another series is under way"""
        x = t.get("series")
        if not x: return True
        if x["part"] > 1:
            prev = series[x["id"]].get(x["part"] - 1)
            return bool(prev) and prev["slug"] in approved
        return not (busy - {x["id"]})
    pool = sorted([t for t in topics if not blocked(t) and t.get("status") != "retired" and series_ok(t)],
                  key=lambda t: (t["slug"] in last, recency(t), topics.index(t)))
    def last_used(field, value):
        ds = [day(r.get("run_date") or r["created_at"]) for r in posts if r.get(field) == value]
        return max(ds, default=dt.date.min)
    subj = sorted(["Math", "Physics"], key=lambda s: last_used("subject", s))
    tier = sorted(["hook", "curriculum"], key=lambda s: last_used("tier", s))
    vis = {t["slug"]: t.get("visual") == "3d" for t in topics}
    dated = sorted((r for r in posts if r.get("topic_slug") in vis), key=lambda r: r.get("created_at") or r.get("run_date") or "", reverse=True)
    recent = [vis[r["topic_slug"]] for r in dated]
    picks, seen_series = [], set()
    while len(picks) < a.n and (new := [t for t in pool if up_next(t) and t not in picks]):       # the newest batch first
        want_s = subj[0] if not picks or picks[-1]["subject"] != subj[0] else subj[1]
        picks.append(min(new, key=lambda t: (-research_day(t).toordinal(), t["subject"] != want_s, pool.index(t))))
    front = {t["slug"] for t in picks}
    # then a series part that's due (its previous part approved), one per series and run
    for t in pool:
        x = t.get("series")
        if x and x["part"] > 1 and x["id"] not in seen_series and len(picks) < a.n:
            picks.append(t); seen_series.add(x["id"])
    off = 1 if picks and picks[-1]["subject"] == subj[len(picks) % 2] else 0   # the next pick takes the other subject
    # one long post every other day (Armaan, 2026-12-19: short by default, the odd long one); a due series part is
    # always long, since it continues a long story
    n_long = min(a.n, 1 if long_day(today) or any(t.get("series") and t["series"]["part"] > 1 for t in picks) else 0)
    for i in range(len(picks), a.n):
        want_s, want_t = subj[(i + off) % 2], tier[(i + off) % 2]
        want_v = want_3d([vis[t["slug"]] for t in reversed(picks)] + recent)
        want_f = sum(1 for t in picks if (t.get("famous") or t.get("series")) and t["slug"] not in front) < n_long   # famous topics fill the long slots
        free = [t for t in pool if t not in picks and not (t.get("series") and t["series"]["id"] in seen_series)]
        if not free: break
        best = min(free, key=lambda t: (t["subject"] != want_s, (t.get("visual") == "3d") != want_v,
                                        want_f and not t.get("famous"), t["tier"] != want_t, pool.index(t)))
        picks.append(best)
        if best.get("series"): seen_series.add(best["series"]["id"])
    # the long post (if any): series parts first, then famous topics, then the earliest picks; never one from popular videos
    order = sorted((i for i, t in enumerate(picks) if t["slug"] not in front), key=lambda i: (not picks[i].get("series"), not picks[i].get("famous"), i))
    long_ = set(order[:n_long])
    w = steering_weights("shape", SHAPES); cyc = shape_cycle(w); pos = (today.toordinal() * max(1, a.n)) % len(cyc)
    def take(avoid):   # next shape round the cycle not in avoid (or, if every shape is, simply the next one)
        nonlocal pos
        for j in range(len(cyc)):
            s = cyc[(pos + j) % len(cyc)]
            if s not in avoid: pos = (pos + j + 1) % len(cyc); return s
        s = cyc[pos]; pos = (pos + 1) % len(cyc); return s
    shapes = []
    for _ in picks: shapes.append(take(set(shapes)))
    alts = []
    for i in range(len(picks)):
        s = take(set(shapes) | set(alts))
        alts.append(s if s != shapes[i] else take({shapes[i]}))
    out = [{"n": i + 1, **{k: t[k] for k in ("slug", "subject", "tier", "level", "visual", "formats", "topic", "claim")},
            "shape": shapes[i], "shape_alt": alts[i], "length": "long" if i in long_ else "short",
            **({"famous": True} if t.get("famous") else {}), **({"series": t["series"]} if t.get("series") else {}),
            **({"seen": t["seen"]} if t.get("seen") else {}),
            **({"research": research_day(t).isoformat()} if t["slug"] in front else {})} for i, t in enumerate(picks)]
    tilt = {k: v for k, v in w.items() if v != 1}; feedback = feedback_lines()
    print(json.dumps({"date": a.date, "assignments": out,
                      "feedback": feedback,                         # read before writing: measured adjustments (RUNBOOK.md)
                      "steering": {"shape": tilt} if tilt else {}},  # weights other than 1 that shaped today's shapes
                     indent=1, ensure_ascii=False))
    if tilt: print("steering: shape " + ", ".join(f"{k} ×{v:g}" for k, v in tilt.items()), file=sys.stderr)
    if feedback: print(f'feedback.md: {len(feedback)} line(s) in "feedback" — read them before writing', file=sys.stderr)

def words(s): return set(re.findall(r"[a-z']+", s.lower()))
def norm(s): return re.sub(r"[^a-z0-9]", "", re.sub(r"[*_~]", "", re.sub(r"\[[^\[\]\n]{1,40}\]", " ", s.lower())))

def check(a):
    s = json.load(open(os.path.join(a.reel_dir, "script.json"))); posts = json.load(open(a.posts))
    vo = " ".join(re.sub(r"[*_~]", "", re.sub(r"\[[^\[\]\n]{1,40}\]", " ", l["text"])) for l in s["lines"]); mine = words(vo); bad = []   # audio tags aren't words
    for r in posts:
        if r.get("title") and norm(r["title"]) == norm(s["title"]): bad.append(f"title repeats {r.get('slug')} ({r.get('run_date')})")
        if r.get("vo_text"):
            o = words(r["vo_text"]); j = len(mine & o) / max(1, len(mine | o))
            if j >= 0.6: bad.append(f"voiceover overlaps {r.get('slug')} ({r.get('run_date')}) at {j:.0%}: find a new angle")
    if a.assignment:
        A = json.load(open(a.assignment)); topic = s.get("topic", s.get("slug"))
        e = next((x for x in A.get("assignments", []) if x.get("slug") == topic), None)
        if not e: bad.append(f"topic '{topic}' is not in today's assignment")
        elif os.path.basename(os.path.normpath(a.reel_dir)) == topic: pass   # a pilot used as is keeps its own shape
        else:
            if e.get("shape") and s.get("shape") not in (e["shape"], e.get("shape_alt")):
                bad.append(f"shape '{s.get('shape')}': today this post is assigned '{e['shape']}' (or, if the topic truly can't take it, '{e.get('shape_alt')}')")
            if e.get("length") and s.get("length", "short") != e["length"]:
                bad.append(f"length '{s.get('length', 'short')}': today this post is assigned '{e['length']}' (FORMAT.md \"Length\")")
    if bad: print("REPEAT OR OFF-ASSIGNMENT"); [print("  - " + b) for b in bad]; sys.exit(1)
    print(f"no repeats against {len(posts)} earlier post(s)")

def prev_part(a):
    """The topic slug of the series part before this one (YouTube's related video for a series part), or nothing."""
    data = json.load(open(a.topics))
    topics = data["topics"] if isinstance(data, dict) else data
    t = next((t for t in topics if t["slug"] == a.slug), None)
    if t is None: print(f"no topic {a.slug!r} in {a.topics}", file=sys.stderr); sys.exit(2)
    x = t.get("series")
    if not x or x["part"] <= 1: return
    prev = next((p for p in topics if (p.get("series") or {}).get("id") == x["id"] and p["series"]["part"] == x["part"] - 1), None)
    if prev: print(prev["slug"])

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest="cmd", required=True)
    x = sub.add_parser("assign"); x.add_argument("--posts", required=True); x.add_argument("--topics", required=True)
    x.add_argument("--date", required=True); x.add_argument("--n", type=int, default=2)   # posts per run (Armaan, 2026-12-19: 2, daily runs; was 3 every other day)
    y = sub.add_parser("check"); y.add_argument("reel_dir"); y.add_argument("--posts", required=True); y.add_argument("--assignment")
    z = sub.add_parser("prev-part"); z.add_argument("slug")
    z.add_argument("--topics", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "topics.json"))
    a = ap.parse_args(); {"assign": assign, "check": check, "prev-part": prev_part}[a.cmd](a)
