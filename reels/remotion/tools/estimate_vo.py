"""Estimate voiceover timing from a reel's script.json until the real ElevenLabs take exists.

Usage: python3 tools/estimate_vo.py <reel_dir>   → writes <reel_dir>/vo.json (source "estimate")
Same shape align_vo.py writes from the real take, so scene code keyed to line ids and words doesn't change when the
voice arrives; only the timings move. Rate: 2.4 words/s, measured on the roster voices (eleven_v4).
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vo_lib import LEAD, strip, words_of

WPS, COMMA, LINE_GAP = 2.4, 0.18, 0.42

def main(d):
    script = json.load(open(os.path.join(d, "script.json")))
    t, lines = LEAD, []
    for L in script["lines"]:
        words = words_of(L["text"]); start = t
        for w in words:
            dur = (1 / WPS) * (0.6 + 0.4 * len(w["w"]) / 5)
            w["s"], w["e"] = round(t, 3), round(t + dur, 3); t += dur
            if w["w"].endswith(","): t += COMMA
        lines.append({"id": L["id"], "at": round(start, 3), "dur": round(t - start, 3), "text": strip(L["text"]), "words": words})
        t += LINE_GAP
    vo = {"source": "estimate", "lines": lines, "end": round(t - LINE_GAP, 3)}
    json.dump(vo, open(os.path.join(d, "vo.json"), "w"), indent=1, ensure_ascii=False)
    n = sum(len(l["words"]) for l in lines)
    print(f"{script['slug']}: {n} words, voice ends at {vo['end']:.1f} s (estimate at {WPS} words/s)")

if __name__ == "__main__":
    d = sys.argv[1]
    main(os.path.dirname(d) if d.endswith(".json") else d)
