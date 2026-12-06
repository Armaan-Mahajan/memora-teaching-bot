"""Shared voiceover helpers for estimate_vo.py and align_vo.py.

The script's light markup (*accent*, _brand_, ~wrong~) can span several words; words_of() turns one line into
[{w, hl?}] with the markup removed and the highlight carried across the span. Audio tags ("[deadpan]", voice_lint.TAGS)
are sent to ElevenLabs but are not words: strip() and words_of() drop them.
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_lint import TAG, untag

LEAD = 0.35          # seconds of picture before the first word
MARK = {"*": "accent", "_": "brand", "~": "wrong"}

def strip(text: str) -> str:
    """the words as heard and captioned: markup and audio tags removed"""
    return untag(re.sub(r"[*_~]", "", text))

def words_of(text: str):
    out, cur = [], None
    for raw in untag(text).split():
        if raw[:1] in MARK: cur = MARK[raw[:1]]
        hl = cur
        if cur and raw.rstrip(".,:;!?’'\"")[-1:] in MARK: cur = None
        w = {"w": strip(raw)}
        if hl: w["hl"] = hl
        out.append(w)
    return out

def drop_tags(chars, starts, ends):
    """ElevenLabs' per-character alignment with any audio-tag spans removed and runs of spaces collapsed, so it lines up
    with the untagged script whether or not the API echoed the tags back."""
    text = "".join(chars); keep = [True] * len(chars)
    for m in TAG.finditer(text):
        for k in range(m.start(), m.end()): keep[k] = False
    c2, s2, e2 = [], [], []
    for c, s, e, k in zip(chars, starts, ends, keep):
        if not k or (c == " " and (not c2 or c2[-1] == " ")): continue
        c2.append(c); s2.append(s); e2.append(e)
    while c2 and c2[-1] == " ": c2.pop(); s2.pop(); e2.pop()
    return c2, s2, e2

def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9−-]", "", w.lower())
