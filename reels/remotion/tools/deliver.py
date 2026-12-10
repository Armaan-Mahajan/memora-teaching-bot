#!/usr/bin/env python3
"""deliver.py <date> <post_no> <slug> <work_dir> — gather one rendered post under <work>/out/deliver/ for review.

From <work>/out/<slug>/ (plan.sh render) it copies, named for the chat and the phone:
  <date>-post <n>.mp4             the reel
  <date>-post <n>-image.png       the single image (if script.json has "image")
  <date>-post <n>-carousel.jpg    all carousel slides side by side, to review at a glance (if "carousel")
  <date>-post <n>-carousel.zip    the slides themselves, 01.png …, in posting order
  <date>-post <n>-thumbnail.jpg   the Instagram cover and YouTube Shorts thumbnail (1080×1920)
  <date>-post <n>-thumbnail-alt.jpg  the no-spoiler alternative (if script.json has "thumbnail_alt")
and records the post in <work>/out/deliver/manifest.json, which teach_sql.py sent turns into the history insert (with the
post's shape and timeline: when each voice line was said, and its audio tags, so memora-improvement-bot can line up a
dip in the audience retention curve with the line that caused it).
"""
import json, os, re, shutil, subprocess, sys, zipfile

date, n, slug, work = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date): sys.exit("date must be YYYY-MM-DD")
here = os.path.dirname(os.path.abspath(__file__)); reel = os.path.join(here, "..", "src", "reels", slug)
src = os.path.join(work, "out", slug); out = os.path.join(work, "out", "deliver"); os.makedirs(out, exist_ok=True)
mp4 = os.path.join(src, f"{slug}.mp4")
if not os.path.exists(mp4): sys.exit(f"no render at {mp4}: run plan.sh render {slug} first")
s = json.load(open(os.path.join(reel, "script.json"))); vo = json.load(open(os.path.join(reel, "vo.json")))
topics = {t["slug"]: t for t in json.load(open(os.path.join(here, "..", "..", "..", "topics.json")))["topics"]}
topic = s.get("topic", slug)
if topic not in topics: sys.exit(f"script.json topic '{topic}' is not in topics.json")
base = f"{date}-post {n}"; files = {"reel": f"{base}.mp4"}
shutil.copyfile(mp4, os.path.join(out, files["reel"]))
if os.path.exists(os.path.join(src, "image.png")):
    files["image"] = f"{base}-image.png"; shutil.copyfile(os.path.join(src, "image.png"), os.path.join(out, files["image"]))
for key, name in (("thumbnail", "thumbnail.jpg"), ("thumbnail_alt", "thumbnail-alt.jpg")):
    if os.path.exists(os.path.join(src, name)):
        files[key] = f"{base}-{name}"; shutil.copyfile(os.path.join(src, name), os.path.join(out, files[key]))
if "thumbnail" not in files: sys.exit(f"no thumbnail at {src}/thumbnail.jpg: run plan.sh render {slug} first")
cdir = os.path.join(src, "carousel")
if os.path.isdir(cdir):
    slides = sorted(f for f in os.listdir(cdir) if f.endswith(".png"))
    files["carousel"] = f"{base}-carousel.zip"
    with zipfile.ZipFile(os.path.join(out, files["carousel"]), "w", zipfile.ZIP_DEFLATED) as z:
        for f in slides: z.write(os.path.join(cdir, f), f)
    args = ["ffmpeg", "-loglevel", "error", "-y"]
    for f in slides: args += ["-i", os.path.join(cdir, f)]
    args += ["-filter_complex", "".join(f"[{i}:v]scale=432:540[s{i}];" for i in range(len(slides))) +
             "".join(f"[s{i}]" for i in range(len(slides))) + f"hstack=inputs={len(slides)}", "-frames:v", "1",
             "-q:v", "3", os.path.join(out, f"{base}-carousel.jpg")]
    subprocess.run(args, check=True)
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4],
                           capture_output=True, text=True, check=True).stdout)
man_path = os.path.join(out, "manifest.json")
man = json.load(open(man_path)) if os.path.exists(man_path) else {"date": date, "posts": []}
if man["date"] != date: sys.exit(f"manifest.json is for {man['date']}; clear {out} for a new date")
strip = lambda v: re.sub(r"\s+", " ", re.sub(r"[*_~]", "", re.sub(r"\[[^\[\]\n]{1,40}\]", " ", v or ""))).strip()   # markup and audio tags off
TAG = re.compile(r"\[([^\[\]\n]{1,40})\]")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tone import tone_of   # the reel's one tone (FORMAT.md "Tone")
said = {l.get("id"): l.get("text", "") for l in s["lines"]}   # script text keeps the audio tags vo.json may have dropped
timeline = {"seconds": round(dur, 1), "tone": tone_of(s), "length": s.get("length", "short"),
            "famous": bool(topics[topic].get("famous")), "series": s.get("series"),   # FORMAT.md "Length", "Series": for the improvement bot
            "cold_open": True, "lines": [
    {"id": l.get("id"), "at": round(l["at"], 2), "dur": round(l["dur"], 2), "text": strip(l["text"]),
     "tags": [t.strip().lower() for t in TAG.findall(said.get(l.get("id"), l["text"]))]} for l in vo["lines"]]}
man["posts"] = [p for p in man["posts"] if p["post_no"] != n] + [{
    "post_no": n, "slug": slug, "topic_slug": topic, "subject": s["subject"], "level": s["level"], "tier": topics[topic]["tier"],
    "title": strip(s["title"]), "reveal": strip(s.get("reveal")), "vo_text": " ".join(strip(l["text"]) for l in s["lines"]),
    "voice": vo.get("voice") if vo.get("source") == "elevenlabs" else None, "seconds": round(dur, 1), "files": files,
    "shape": s.get("shape"), "timeline": timeline}]   # for memora-improvement-bot: which arc, and when each line was said
man["posts"].sort(key=lambda p: p["post_no"])
json.dump(man, open(man_path, "w"), indent=1, ensure_ascii=False)
print(f"post {n} ({slug}): " + ", ".join(files.values()) + f" → {out}")
