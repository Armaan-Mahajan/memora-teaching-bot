"""Shared voiceover helpers for estimate_vo.py and align_vo.py.

The script's light markup (*accent*, _brand_, ~wrong~) can span several words; words_of() turns one line into
[{w, hl?}] with the markup removed and the highlight carried across the span.
"""
import re

LEAD = 0.35          # seconds of picture before the first word
MARK = {"*": "accent", "_": "brand", "~": "wrong"}

def strip(text: str) -> str:
    return re.sub(r"[*_~]", "", text)

def words_of(text: str):
    out, cur = [], None
    for raw in text.split():
        if raw[:1] in MARK: cur = MARK[raw[:1]]
        hl = cur
        if cur and raw.rstrip(".,:;!?’'\"")[-1:] in MARK: cur = None
        w = {"w": strip(raw)}
        if hl: w["hl"] = hl
        out.append(w)
    return out

def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9−-]", "", w.lower())
