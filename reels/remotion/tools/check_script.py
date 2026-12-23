"""check_script.py <reel_dir> — the script against FORMAT.md before anything is computed or voiced.

Checks: required fields; the topic (script "topic", default the slug) is in topics.json; unique, lowercase line ids; the
word count and estimated length for the script's "length" (config.json: short 55–80 words / 25–40 s, long 150–260 words /
60–125 s, at the 2.4 words/s budget); title and reveal ≤ 52 characters with at least one highlighted word; markup balanced;
carousel and image and thumbnail refer to real lines (a thumbnail is required), and the carousel ends on the payoff line; numbers spoken as words ("minus three",
not "-3") so captions match the voice; a "shape" from FORMAT.md with its visible signature; voice_lint.py (written-not-said
habits) on the lines, title and reveal.
The hook (FORMAT.md "The hook"): a "kicker" (the name over the title); the title and line 1 are claims, never questions;
the payoff line calls back to the hook (shares a content word with line 1 or the title).
Long scripts (FORMAT.md "Length"): "story" names the lines of the worked example and the real-world line (and the history
line, when there is one); each history / real-world line has a "sources" entry with a URL for the fact check.
Series (FORMAT.md "Series"): "series" must match the topic's in topics.json; a part that isn't the last ends with a line
"next" naming the next part and asking for the follow; nothing else may ask for one.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_lint import lint, untag
from tone import tone_problems   # one tone for the whole reel (FORMAT.md "Tone")
from history import SHAPES

STOP = set("""about above after again against also because been before being below between both came come could does doing
down during each even every from further have having here into itself just like made make many more most much must never only
other over same should since some such than that their them then there these they thing things this those through under until
very want were what when where which while will with would your yours that's it's there's here's""".split())


def content(text):
    """the words that carry meaning, stemmed: 4+ letters, not a stopword; the first 5 letters of long words"""
    out = set()
    for w in re.findall(r"[a-z']+", re.sub(r"[*_~]", "", untag(text)).lower()):
        w = w.strip("'")
        if len(w) < 4 or w in STOP: continue
        out.add(w[:5] if len(w) > 5 else w.rstrip("s"))
    return out


def plain(t): return untag(re.sub(r"[*_~]", "", t or "")).strip()


def hook_problems(s, L):
    p = []
    k = s.get("kicker")
    if not k: p.append('missing "kicker": the name of the thing, set small over the title ("The Koch snowflake")')
    elif len(k) > 32 or re.search(r"[*_~?]", k): p.append("kicker: ≤ 32 characters, plain text, no question")
    if plain(s.get("title")).endswith("?") or "?" in plain(s.get("title")):
        p.append("title: make it a claim that sounds wrong (\"This *edge* never ends\"), never a question (FORMAT.md \"The hook\")")
    if s.get("subtitle") and (len(plain(s["subtitle"])) > 48 or re.search(r"[*_~]", s["subtitle"])):
        p.append("subtitle: ≤ 48 characters, plain text")
    if L and "?" in L[0]:
        p.append("line 1: the hook is a claim that sounds wrong but turns out true, said over the finished picture; never a question")
    payoff = L[-2] if len(L) > 1 and s["lines"][-1].get("id") == "next" else (L[-1] if L else "")
    if L and not content(payoff) & (content(L[0]) | content(s.get("title", ""))):
        p.append("payoff line: no callback to the hook: end on the claim from line 1 or the title, now explained "
                 "(it must share a key word with them)")
    return p


def story_problems(s, ids, length):
    p = []; story = s.get("story") or {}; src = {x.get("line"): x for x in s.get("sources", []) if isinstance(x, dict)}
    for x in s.get("sources", []):
        if x.get("line") not in ids: p.append(f"sources: unknown line '{x.get('line')}'")
        if not str(x.get("url", "")).startswith(("https://", "http://")): p.append(f"sources: line '{x.get('line')}' needs a \"url\"")
    if length != "long": return p
    for k in ("example", "real_world"):
        if not story.get(k): p.append(f'story.{k}: a long script names the line of its {"worked example" if k == "example" else "real-world line"}')
    for k, v in story.items():
        if k not in ("example", "real_world", "history"): p.append(f"story: unknown beat '{k}' (example, real_world, history)")
        elif v not in ids: p.append(f"story.{k}: unknown line '{v}'")
        elif k in ("real_world", "history") and v not in src:
            p.append(f'story.{k}: line \'{v}\' states a fact compute.py can\'t check: add {{"line": "{v}", "url": "…"}} to "sources"')
    return p


def series_problems(s, topic, L, ids):
    p = []; mine, theirs = s.get("series"), topic.get("series")
    if mine or theirs:
        if not mine or not theirs or any(mine.get(k) != theirs.get(k) for k in ("id", "part", "of")):
            p.append(f'series: must be the topic\'s own from topics.json ({json.dumps({k: (theirs or {}).get(k) for k in ("id", "part", "of")}) if theirs else "this topic is in no series"})')
    last_part = not mine or mine.get("part") == mine.get("of")
    has_next = bool(ids) and ids[-1] == "next"
    if not last_part and not has_next:
        p.append('series: end with a line "next" that names the next part and asks for the follow ("Part two is … Follow so you catch it.")')
    if has_next and last_part:
        p.append('series: only a series part that isn\'t the last ends with a "next" line')
    for i, l in enumerate(L):
        if re.search(r"\bfollow\b", l, re.I) and not (has_next and not last_part and i == len(L) - 1):
            p.append(f"line {i + 1}: only a series' \"next\" line asks for the follow")
    if has_next and not last_part and not (re.search(r"\bpart\b", L[-1], re.I) and re.search(r"\bfollow\b", L[-1], re.I)):
        p.append('series: the "next" line names the next part ("Part two is …") and asks for the follow')
    return p


d = sys.argv[1].rstrip("/"); p = []
cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "config.json")))
s = json.load(open(os.path.join(d, "script.json")))
for k in ("slug", "subject", "level", "title", "reveal", "lines"):
    if k not in s: p.append(f"missing '{k}'")
if s.get("slug") != os.path.basename(d): p.append(f"slug '{s.get('slug')}' must equal the folder name '{os.path.basename(d)}'")
if s.get("subject") not in ("Math", "Physics"): p.append("subject must be Math or Physics")
if s.get("level") not in ("younger", "upper", "both"): p.append("level must be younger, upper or both")
topics = {t["slug"]: t for t in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "topics.json")))["topics"]}
if s.get("topic", s.get("slug")) not in topics: p.append(f"topic '{s.get('topic', s.get('slug'))}' is not a topics.json slug (set \"topic\" when the folder name differs)")
ids = [l.get("id", "") for l in s.get("lines", [])]
if len(set(ids)) != len(ids): p.append("line ids must be unique")
for i in ids:
    if not re.fullmatch(r"[a-z][a-z0-9-]*", i): p.append(f"line id '{i}' must be lowercase letters/digits/hyphens")
text = " ".join(l.get("text", "") for l in s.get("lines", []))
words = len(untag(text).split())          # audio tags ("[deadpan]") are sent to the voice but aren't spoken words
length = s.get("length", "short")
if length not in cfg["seconds"]: p.append(f'length must be one of {sorted(cfg["seconds"])} (today\'s assignment names it)'); length = "short"
(lo, hi), (wlo, whi) = cfg["seconds"][length], cfg["words"][length]; wps = cfg["words_per_second_budget"]
est = words / wps + 0.42 * max(0, len(ids) - 1) * 0.5
if not wlo <= words <= whi: p.append(f"{words} words; a {length} script has {wlo}–{whi}")
if not lo <= est + 4.5 <= hi: p.append(f"estimated length {est + 4.5:.0f} s (voice + end card) is outside {lo}–{hi} s for a {length} script")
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
# a carousel / image slide shows its WHOLE line as the caption, centred on the caption band: past ~2 lines it grows up
# into the stage (caption_check.py then fails the slide after the voice take is paid for), so catch it here
for c in s.get("carousel", []) + ([s["image"]] if s.get("image") else []):
    L = next((l for l in s.get("lines", []) if l.get("id") == c.get("line")), None)
    if L and len(untag(re.sub(r"[*_~]", "", L["text"]))) > 72:
        p.append(f"line '{L['id']}' is a carousel/image slide: {len(untag(re.sub(r'[*_~]', '', L['text'])))} characters, max 72 (its whole-line caption must stay at 2 lines)")
if s.get("carousel") and not 5 <= len(s["carousel"]) + 1 <= 10: p.append("carousel: 5–10 slides including the end card")
# the carousel's last slide is the one people save: the payoff line, with the finished picture under the answer title
# (stills.mjs checks the title has changed by then)
if s.get("carousel") and ids:
    payoff = ids[-2] if ids[-1] == "next" and len(ids) > 1 else ids[-1]
    if s["carousel"][-1].get("line") != payoff:
        p.append(f"carousel: it ends on line '{s['carousel'][-1].get('line')}'; end it on the payoff line '{payoff}' "
                 "(≤ 72 characters), the finished picture under the answer: that's the slide people save")
# shape (FORMAT.md "Shapes"): the ones with a visible signature are checked here; history.py check holds it to the assignment
shape, L = s.get("shape"), [untag(re.sub(r"[*_~]", "", l.get("text", ""))) for l in s.get("lines", [])]
if shape not in SHAPES: p.append(f"shape must be one of {SHAPES} (today's assignment names it)")
elif L:
    half = s.get("lines", [])[: max(1, len(L) // 2)]
    if shape == "puzzle" and not any(l.rstrip().endswith("?") for l in L[1:3]):
        p.append("shape puzzle: after the claim, line 2 or 3 asks the question the picture then answers (ends with '?')")
    if shape == "wrong-guess" and not any("~" in l.get("text", "") for l in half):
        p.append("shape wrong-guess: say the tempting answer in the first half and mark it ~wrong~ when the picture kills it")
    if shape == "picture-first" and len(" ".join(L[1:3]).split()) > 12:
        p.append(f"shape picture-first: after the hook, the next two lines are the picture almost alone, ≤ 12 words (now {len(' '.join(L[1:3]).split())})")
    if shape == "backwards" and L[0].rstrip().endswith("?"):
        p.append("shape backwards: line 1 states the surprising result as a fact (not a question); the rest works back to why")
p += hook_problems(s, L)
p += story_problems(s, ids, length)
p += series_problems(s, topics.get(s.get("topic", s.get("slug")), {}), L, ids)
p += lint([l.get("text", "") for l in s.get("lines", [])], spoken=True, label=lambda i: f"line '{ids[i]}'")
p += tone_problems(s, where='')
p += lint([s.get("title", ""), s.get("reveal", "")], spoken=False, label=lambda i: ("title", "reveal")[i])
if p:
    print("SCRIPT CHECK FAILED"); [print("  - " + x) for x in p]; sys.exit(1)
print(f"script ok: {words} words, ~{est:.0f} s spoken, {len(ids)} lines")
