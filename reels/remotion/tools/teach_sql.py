#!/usr/bin/env python3
"""SQL for the teaching_posts history table (schema in supabase/teaching_posts.sql). Like the outreach bot's reel_sql.py
this only prints SQL; the routine runs it with its Supabase connector (execute_sql) exactly as printed. Never hand-write
these statements: titles, voice lines and captions contain apostrophes and symbols, and the quoting here keeps them intact.

  teach_sql.py sent <work>/out/deliver/manifest.json
      after delivery: one row per post (status 'sent'). Re-running for the same date/post number replaces the row.
  teach_sql.py verdict <date> <verdict.json>
      after Armaan's review. verdict.json:
        {"approved": [{"post_no": 1, "posted_as": ["reel", "carousel"], "caption": "...",
                       "hashtags": ["#physics", "#mathtok", "#studytok", "#stem", "#memora"]}],
         "rejected": [2]}
"""
import json, sys


def q(v):
    """Printable-ASCII SQL string; anything else (×, −, π, emoji, newlines) becomes chr(<code point>), because the trip
    into an execute_sql call mangles non-ASCII and backslashes (outreach bot, confirmed 2026-10-14)."""
    if v is None: return "NULL"
    parts, run = [], []
    for ch in str(v):
        if " " <= ch <= "~" and ch != "\\": run.append("''" if ch == "'" else ch)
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


def verdict(date, path):
    v = json.load(open(path)); out = []
    for a in v.get("approved", []):
        tags = a.get("hashtags") or []
        if len(tags) != 5 or tags[-1].lower() != "#memora": sys.exit(f"post {a.get('post_no')}: exactly 5 hashtags, the last #memora")
        if not (a.get("caption") or "").strip(): sys.exit(f"post {a.get('post_no')}: caption missing")
        pa = a.get("posted_as") or []
        if not pa or any(x not in ("reel", "carousel", "image") for x in pa): sys.exit(f"post {a.get('post_no')}: posted_as ⊆ reel/carousel/image")
        out.append(f"update public.teaching_posts set status = 'approved', posted_as = {arr(pa)}, caption = {q(a['caption'])}, "
                   f"hashtags = {arr(tags)}, decided_at = now() where run_date = {q(date)} and post_no = {int(a['post_no'])};")
    for n in v.get("rejected", []):
        out.append(f"update public.teaching_posts set status = 'rejected', posted_as = '{{}}', caption = null, hashtags = '{{}}', "
                   f"decided_at = now() where run_date = {q(date)} and post_no = {int(n)};")
    if not out: sys.exit("verdict.json lists no posts")
    print("\n".join(out) + f"\nselect post_no, slug, status, posted_as from public.teaching_posts where run_date = {q(date)} order by post_no;")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "sent": sent(sys.argv[2])
    elif len(sys.argv) == 4 and sys.argv[1] == "verdict": verdict(sys.argv[2], sys.argv[3])
    else: sys.exit(__doc__)
