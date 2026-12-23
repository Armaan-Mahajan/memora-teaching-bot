#!/usr/bin/env python3
"""SQL for the teaching_posts history table (schema in supabase/teaching_posts.sql). Like the outreach bot's reel_sql.py
this only prints SQL; the routine runs it with its Supabase connector (execute_sql) exactly as printed. Never hand-write
these statements: titles, voice lines and captions contain apostrophes and symbols, and the quoting here keeps them intact.

  teach_sql.py sent <work>/out/deliver/manifest.json
      after delivery: one row per post (status 'sent'). Re-running for the same date/post number replaces the row. Also
      sets shape and timeline (for memora-improvement-bot) once those columns exist; before that they're skipped.
  teach_sql.py verdict <date> <verdict.json>
      after Armaan's review. verdict.json (every post sent that day is either approved or rejected):
        {"approved": [
           {"post_no": 1, "posted_as": ["reel"],
            "instagram": {"cover_title": "Which ramp is fastest?", "caption": "...",
                          "hashtags": ["#physics", "#mathtok", "#studytok", "#stem", "#memora"]},
            "youtube":   {"title": "... #shorts #physics #brachistochrone", "description": "...",
                          "hashtags": ["#cycloid", "#stem", "#memora"], "tags": ["brachistochrone", ..., "memora"]}},
           {"post_no": 2, "posted_as": ["carousel", "image"],
            "instagram": {"caption": "...", "hashtags": [...], "alt_text": {"carousel": ["...", ...], "image": ["..."]}}}],
         "rejected": [3]}
      A post posted as a reel needs both blocks (and an Instagram cover_title); static posts only "instagram".
      A carousel or an image on Instagram needs its alt_text: one text per slide, the end card too (counted against the
      delivered slides when they are there). The database hands them to Instagram with the pictures.
      caption / hashtags get the Instagram ones (history.py reads those). The whole set goes in the platforms jsonb
      column (supabase/teaching_posts_platforms.sql) when that column exists; until then it's skipped, not an error.
"""
import json, os, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_lint import alt_problems


def q(v, dollar=False):
    """Printable-ASCII SQL string; anything else (×, −, π, emoji, newlines) becomes chr(<code point>), because the trip
    into an execute_sql call mangles non-ASCII and backslashes (outreach bot, confirmed 2026-10-14). dollar=True also
    encodes "$", for values placed inside a dollar-quoted DO block, where text could otherwise end the block."""
    if v is None: return "NULL"
    parts, run = [], []
    for ch in str(v):
        if " " <= ch <= "~" and ch != "\\" and not (dollar and ch == "$"): run.append("''" if ch == "'" else ch)
        else:
            if run: parts.append("'" + "".join(run) + "'"); run = []
            parts.append(f"chr({ord(ch)})")
    if run or not parts: parts.append("'" + "".join(run) + "'")
    return parts[0] if len(parts) == 1 else "(" + " || ".join(parts) + ")"


def arr(vals): return "ARRAY[" + ", ".join(q(v) for v in vals) + "]::text[]" if vals else "'{}'::text[]"


def sent(path):
    m = json.load(open(path)); rows = []
    for p in m["posts"]:
        rows.append("(" + ", ".join([q(m["date"]), str(int(p["post_no"])), q(p["slug"]), q(p["topic_slug"]), q(p["subject"]),
                    q(p["level"]), q(p["tier"]), q(p["title"]), q(p["reveal"]), q(p["vo_text"]), q(p["voice"]),
                    "NULL" if p.get("seconds") is None else str(float(p["seconds"])), arr(sorted(k for k in p["files"] if k in ("reel", "carousel", "image")))]) + ")")
    if not rows: sys.exit("manifest.json lists no posts")
    print("insert into public.teaching_posts (run_date, post_no, slug, topic_slug, subject, level, tier, title, reveal, vo_text, "
          "voice, seconds, delivered)\nvalues\n  " + ",\n  ".join(rows) +
          "\non conflict (run_date, post_no) do update set slug = excluded.slug, topic_slug = excluded.topic_slug, "
          "subject = excluded.subject, level = excluded.level, tier = excluded.tier, title = excluded.title, "
          "reveal = excluded.reveal, vo_text = excluded.vo_text, voice = excluded.voice, seconds = excluded.seconds, "
          "delivered = excluded.delivered, status = 'sent', posted_as = '{}', caption = null, hashtags = '{}', decided_at = null"
          "\nreturning run_date, post_no, slug, status;")
    for p in m["posts"]:   # shape and timeline: only once their columns exist (supabase/teaching_posts_timeline.sql)
        for col, val, cast in (("shape", q(p.get("shape"), dollar=True), "text"),
                               ("timeline", q(json.dumps(p["timeline"], ensure_ascii=False) if p.get("timeline") else None, dollar=True), "jsonb")):
            print(if_column(col, f"update public.teaching_posts set {col} = $1::{cast} where run_date = $2::date and post_no = $3",
                            val, q(m["date"]), str(int(p["post_no"]))))


def if_column(col, stmt, *args):
    """Run <stmt> ($1, $2… bound to args) only if teaching_posts.<col> exists. PL/pgSQL plans a statement when it first
    runs, so the update inside the IF never touches a missing column."""
    return ("do $tp$ begin if exists (select 1 from information_schema.columns where table_schema = 'public' and "
            f"table_name = 'teaching_posts' and column_name = '{col}') then execute " + q(stmt, dollar=True) +
            " using " + ", ".join(args) + "; end if; end $tp$;")


def slide_count(verdict_path, date, n):
    """How many slides post n's delivered carousel has, or None when the files aren't there (a verdict given later)."""
    d = os.path.join(os.path.dirname(os.path.abspath(verdict_path)), "out", "deliver")
    try:
        m = json.load(open(os.path.join(d, "manifest.json"), encoding="utf-8"))
        name = next(p["files"]["carousel"] for p in m["posts"] if m["date"] == date and p["post_no"] == n)
        with zipfile.ZipFile(os.path.join(d, name)) as z: return len(z.namelist())
    except (OSError, ValueError, KeyError, StopIteration, zipfile.BadZipFile): return None


def verdict(date, path):
    v = json.load(open(path)); out = []
    for a in v.get("approved", []):
        n = int(a["post_no"]); pa = a.get("posted_as") or []
        if not pa or any(x not in ("reel", "carousel", "image") for x in pa): sys.exit(f"post {n}: posted_as ⊆ reel/carousel/image")
        # where it goes: "platforms" (default: Instagram, plus YouTube Shorts for a reel). YouTube takes reels only.
        on = a.get("platforms") or (["instagram", "youtube"] if "reel" in pa else ["instagram"])
        if not on or any(x not in ("instagram", "youtube") for x in on): sys.exit(f"post {n}: platforms ⊆ instagram/youtube")
        if "youtube" in on and "reel" not in pa: sys.exit(f"post {n}: YouTube Shorts takes reels only (posted_as has no reel)")
        platforms = {}
        ig = a.get("instagram") or {"caption": a.get("caption"), "hashtags": a.get("hashtags")}   # older verdicts: top level
        tags = (ig.get("hashtags") or []) if "instagram" in on else []
        if "instagram" in on:
            if len(tags) != 5 or tags[-1].lower() != "#memora": sys.exit(f"post {n}: Instagram needs exactly 5 hashtags, the last #memora")
            if not (ig.get("caption") or "").strip(): sys.exit(f"post {n}: Instagram caption missing")
            if "reel" in pa and not (ig.get("cover_title") or "").strip(): sys.exit(f"post {n}: a reel on Instagram needs the cover_title")
            platforms["instagram"] = {k: ig.get(k) for k in ("cover_title", "caption", "hashtags") if ig.get(k) is not None}
            for kind in (k for k in ("carousel", "image") if k in pa):
                given = ig.get("alt_text"); texts = given.get(kind) if isinstance(given, dict) else None
                probs = alt_problems(texts, slide_count(path, date, n) if kind == "carousel" else 1)
                if probs: sys.exit(f"post {n}: instagram.alt_text.{kind} isn't ready:\n  - " + "\n  - ".join(probs))
                platforms["instagram"].setdefault("alt_text", {})[kind] = texts
        if "youtube" in on:
            yt = a.get("youtube") or {}
            for k in ("title", "description", "hashtags", "tags"):
                if not yt.get(k): sys.exit(f"post {n}: a reel needs youtube.{k} (run yt_meta.py on it first)")
            if len(yt["hashtags"]) != 3 or yt["hashtags"][-1].lower() != "#memora": sys.exit(f"post {n}: YouTube description needs 3 hashtags, the last #memora")
            platforms["youtube"] = {k: yt[k] for k in ("title", "description", "hashtags", "tags")}
        out.append(f"update public.teaching_posts set status = 'approved', posted_as = {arr(pa)}, caption = {q(ig.get('caption') if 'instagram' in on else None)}, "
                   f"hashtags = {arr(tags)}, decided_at = now() where run_date = {q(date)} and post_no = {n};")
        # platforms: only once the proposed column exists. PL/pgSQL plans a statement when it first runs, so the update
        # inside the IF never touches a missing column.
        out.append("do $tp$ begin if exists (select 1 from information_schema.columns where table_schema = 'public' and "
                   "table_name = 'teaching_posts' and column_name = 'platforms') then execute 'update public.teaching_posts "
                   "set platforms = $1::jsonb where run_date = $2::date and post_no = $3' using "
                   f"{q(json.dumps(platforms, ensure_ascii=False), dollar=True)}, {q(date)}, {n}; end if; end $tp$;")
    for n in v.get("rejected", []):
        out.append(f"update public.teaching_posts set status = 'rejected', posted_as = '{{}}', caption = null, hashtags = '{{}}', "
                   f"decided_at = now() where run_date = {q(date)} and post_no = {int(n)};")
        out.append("do $tp$ begin if exists (select 1 from information_schema.columns where table_schema = 'public' and "
                   "table_name = 'teaching_posts' and column_name = 'platforms') then execute 'update public.teaching_posts "
                   f"set platforms = null where run_date = $1::date and post_no = $2' using {q(date)}, {int(n)}; end if; end $tp$;")
    if not out: sys.exit("verdict.json lists no posts")
    print("\n".join(out) + f"\nselect post_no, slug, status, posted_as, caption is not null as captioned, "
          "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'teaching_posts' "
          f"and column_name = 'platforms') as platforms_column from public.teaching_posts where run_date = {q(date)} order by post_no;")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "sent": sent(sys.argv[2])
    elif len(sys.argv) == 4 and sys.argv[1] == "verdict": verdict(sys.argv[2], sys.argv[3])
    else: sys.exit(__doc__)
