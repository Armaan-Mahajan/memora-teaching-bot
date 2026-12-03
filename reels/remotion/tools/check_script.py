"""check_script.py <reel_dir> — the script against FORMAT.md before anything is computed or voiced.

Checks: required fields; the topic (script "topic", default the slug) is in topics.json; unique, lowercase line ids; 85–130 words; estimated voice length inside config seconds
(at the 2.4 words/s budget); title ≤ 52 characters with at least one highlighted word; markup balanced; carousel and
image and thumbnail refer to real lines (a thumbnail is required); numbers spoken as words ("minus three", not "-3") so captions match the voice.
"""
import json, os, re, sys

d = sys.argv[1].rstrip("/"); p = []
cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "config.json")))
s = json.load(open(os.path.join(d, "script.json")))
for k in ("slug", "subject", "level", "title", "reveal", "lines"):
    if k not in s: p.append(f"missing '{k}'")
if s.get("slug") != os.path.basename(d): p.append(f"slug '{s.get('slug')}' must equal the folder name '{os.path.basename(d)}'")
if s.get("subject") not in ("Math", "Physics"): p.append("subject must be Math or Physics")
if s.get("level") not in ("younger", "upper", "both"): p.append("level must be younger, upper or both")
topics = {t["slug"] for t in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "topics.json")))["topics"]}
if s.get("topic", s.get("slug")) not in topics: p.append(f"topic '{s.get('topic', s.get('slug'))}' is not a topics.json slug (set \"topic\" when the folder name differs)")
ids = [l.get("id", "") for l in s.get("lines", [])]
if len(set(ids)) != len(ids): p.append("line ids must be unique")
for i in ids:
    if not re.fullmatch(r"[a-z][a-z0-9-]*", i): p.append(f"line id '{i}' must be lowercase letters/digits/hyphens")
text = " ".join(l.get("text", "") for l in s.get("lines", []))
words = len(text.split())
lo, hi = cfg["seconds"]; wps = cfg["words_per_second_budget"]
est = words / wps + 0.42 * max(0, len(ids) - 1) * 0.5
if not 85 <= words <= 130: p.append(f"{words} words; aim for 85–130 (35–50 s spoken)")
if not lo <= est + 4.5 <= hi: p.append(f"estimated length {est + 4.5:.0f} s (voice + end card) is outside {lo}–{hi} s")
for f in ("title", "reveal"):
    v = s.get(f, "")
    if len(re.sub(r"[*_~]", "", v)) > 52: p.append(f"{f} is too long for two lines at 64 px (≤ 52 characters)")
    if not re.search(r"[*_~]", v): p.append(f"{f}: highlight the key word(s) with *accent* or _brand_")
for l in s.get("lines", []):
    for ch in "*_~":
        if l["text"].count(ch) % 2: p.append(f"line '{l['id']}': unbalanced '{ch}' markup")
    if re.search(r"(?<![\w.])[−-]\d|\d+\s*[a-z]\b|\^|=|×", l["text"]):
        p.append(f"line '{l['id']}': write maths as it's spoken (\"minus three\", \"three i\", \"times\") so the captions match the voice")
if not s.get("thumbnail"): p.append('missing "thumbnail": {"line": "<id>", "at": 0..1, "plus": s} — the cover / Shorts thumbnail: '
                                    "hook title over the complete, labelled diagram")
stills = s.get("carousel", []) + [s[k] for k in ("image", "thumbnail", "thumbnail_alt") if s.get(k)]
for c in stills:
    if c.get("line") not in ids: p.append(f"carousel/image/thumbnail refers to unknown line '{c.get('line')}'")
    if not 0 <= c.get("at", 0.95) <= 1: p.append(f"still on line '{c.get('line')}': at must be 0..1 (how far through the line)")
if s.get("carousel") and not 5 <= len(s["carousel"]) + 1 <= 10: p.append("carousel: 5–10 slides including the end card")
if p:
    print("SCRIPT CHECK FAILED"); [print("  - " + x) for x in p]; sys.exit(1)
print(f"script ok: {words} words, ~{est:.0f} s spoken, {len(ids)} lines")
