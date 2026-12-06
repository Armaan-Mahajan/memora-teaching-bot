"""Turn an ElevenLabs one-take (take.json, from reels/voice/take.mjs) into the reel's vo.json.

Usage: python3 tools/align_vo.py <reel_dir>
ElevenLabs returns per-character start/end times for the exact text sent (the script's lines, markup removed, joined by
single spaces). This walks that text word by word, takes each word's time from its first and last character, and cuts the
words back into the script's lines. Highlights come from the script's markup. Times are shifted by LEAD so the picture has
a beat before the first word; the audio is placed at the same offset (vo.audio.at).
Fails loudly if the alignment doesn't match the script (a changed script needs a new take).
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vo_lib import LEAD, drop_tags, strip, words_of

def main(d):
    script = json.load(open(os.path.join(d, "script.json")))
    take = json.load(open(os.path.join(d, "take.json")))
    al = take["alignment"]
    chars, starts, ends = drop_tags(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"])
    text = "".join(chars)
    expect = " ".join(strip(l["text"]) for l in script["lines"])     # audio tags were sent but aren't words (vo_lib.drop_tags)
    if text != expect or strip(take["text"]) != expect:
        sys.exit("align: take.json was recorded from different text than script.json; record a new take (plan.sh voice)")
    pos, lines = 0, []
    for L in script["lines"]:
        words = words_of(L["text"])
        for w in words:
            while pos < len(text) and text[pos] == " ": pos += 1
            j = pos + len(w["w"])
            if text[pos:j] != w["w"]: sys.exit(f"align: expected '{w['w']}' at character {pos}, found '{text[pos:j]}'")
            w["s"], w["e"] = round(starts[pos] + LEAD, 3), round(ends[j - 1] + LEAD, 3)
            pos = j
        lines.append({"id": L["id"], "at": words[0]["s"], "dur": round(words[-1]["e"] - words[0]["s"], 3),
                      "text": strip(L["text"]), "words": words})
    vo = {"source": "elevenlabs", "voice": take["voice"], "model": take["model"], "lines": lines,
          "end": lines[-1]["words"][-1]["e"], "audio": {"file": take["file"], "at": LEAD}}
    json.dump(vo, open(os.path.join(d, "vo.json"), "w"), indent=1, ensure_ascii=False)
    n = sum(len(l["words"]) for l in lines)
    print(f"{script['slug']}: aligned {n} words from {take['voice']}, voice ends at {vo['end']:.1f} s "
          f"({n / (vo['end'] - LEAD):.2f} words/s)")

if __name__ == "__main__":
    main(sys.argv[1])
