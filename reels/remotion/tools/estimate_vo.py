"""Estimate voiceover timing from a reel's script.json until the real ElevenLabs take exists.

Usage: python3 tools/estimate_vo.py src/reels/<slug>/script.json   → writes src/reels/<slug>/vo.json
The output has the same shape tools/align_vo.py (planned) will write from ElevenLabs' character alignment, so scene code
keyed to line ids doesn't change when the real voice arrives; only the timings move.
Rate: 2.4 words/s, the measured rate of the outreach bot's roster voices on eleven_v4 (reels/KIT.md there).
"""
import json, re, sys, os

WPS = 2.4
COMMA, LINE_GAP, LEAD = 0.18, 0.42, 0.35

def words_of(text):
    out = []
    for tok in text.split():
        hl = None
        if tok.startswith("*"): hl = "accent"
        elif tok.startswith("_"): hl = "brand"
        elif tok.startswith("~"): hl = "wrong"
        out.append({"raw": tok, "hl": hl})
    # markup can span several words (*minus one*): carry the color until the closing mark
    cur = None
    for w in out:
        r = w["raw"]
        opener = r[:1] if r[:1] in "*_~" else None
        if opener: cur = {"*": "accent", "_": "brand", "~": "wrong"}[opener]
        w["hl"] = cur
        stripped = r.rstrip(".,:;!?")
        if cur and stripped[-1:] in "*_~": cur = None
        w["w"] = re.sub(r"[*_~]", "", r)
    return [{"w": w["w"], "hl": w["hl"]} if w["hl"] else {"w": w["w"]} for w in out]

def main(path):
    script = json.load(open(path))
    t, lines = LEAD, []
    for L in script["lines"]:
        words = words_of(L["text"]); start = t
        for w in words:
            dur = (1 / WPS) * (0.6 + 0.4 * len(w["w"]) / 5)
            w["s"], w["e"] = round(t, 3), round(t + dur, 3); t += dur
            if w["w"].endswith(","): t += COMMA
        lines.append({"id": L["id"], "at": round(start, 3), "dur": round(t - start, 3), "text": re.sub(r"[*_~]", "", L["text"]), "words": words})
        t += LINE_GAP
    vo = {"source": "estimate", "lines": lines, "end": round(t - LINE_GAP, 3)}
    out = os.path.join(os.path.dirname(path), "vo.json")
    json.dump(vo, open(out, "w"), indent=1, ensure_ascii=False)
    n = sum(len(l["words"]) for l in lines)
    print(f"{script['slug']}: {n} words, voice ends at {vo['end']:.1f} s (estimate at {WPS} w/s) → {out}")

if __name__ == "__main__":
    main(sys.argv[1])
