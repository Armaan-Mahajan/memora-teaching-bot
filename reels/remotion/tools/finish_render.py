"""finish_render.py <rendered.mp4> <reel_dir> <final.mp4> — verify a render and, if it has a voice, normalise loudness.

Checks (exit 1 on any failure): 1080×1920, 30 fps, length inside config.json "seconds" for the script's "length", an audio stream when the reel
has a real voiceover (vo.json source "elevenlabs"). Loudness: two-pass ffmpeg loudnorm to config "loudness_lufs"
(-15, as the outreach bot), video stream copied untouched. A silent reel (estimated voice) is copied as is.
"""
import json, os, re, shutil, subprocess, sys

src, d, dst = sys.argv[1:4]
cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "config.json")))
vo = json.load(open(os.path.join(d, "vo.json")))
probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", src],
                                  capture_output=True, text=True, check=True).stdout)
v = next(s for s in probe["streams"] if s["codec_type"] == "video")
audio = [s for s in probe["streams"] if s["codec_type"] == "audio"]
dur = float(probe["format"]["duration"]); p = []
if (v["width"], v["height"]) != (1080, 1920): p.append(f"size {v['width']}×{v['height']}, expected 1080×1920")
if v["r_frame_rate"] != "30/1": p.append(f"frame rate {v['r_frame_rate']}, expected 30/1")
length = json.load(open(os.path.join(d, "script.json"))).get("length", "short")   # FORMAT.md "Length"
lo, hi = cfg["seconds"][length]
if not lo <= dur <= hi: p.append(f"length {dur:.1f} s outside {lo}–{hi} s for a {length} reel")
voiced = vo.get("source") == "elevenlabs"
if voiced and not audio: p.append("the reel has a voiceover but the render has no audio stream")
if p:
    print("RENDER CHECK FAILED"); [print("  - " + x) for x in p]; sys.exit(1)
if not voiced:
    shutil.copyfile(src, dst); print(f"ok: {dur:.1f} s, 1080×1920@30, silent (estimated voice timings)"); sys.exit(0)
target = cfg["loudness_lufs"]
first = subprocess.run(["ffmpeg", "-hide_banner", "-i", src, "-af", f"loudnorm=I={target}:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
m = json.loads(re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", first, re.S).group(0))
af = (f"loudnorm=I={target}:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
      f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-c:v", "copy", "-af", af, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", dst], check=True)
after = subprocess.run(["ffmpeg", "-hide_banner", "-i", dst, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
got = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", after)[-1])
if abs(got - target) > 1.0: print(f"RENDER CHECK FAILED\n  - loudness {got} LUFS after normalising, expected {target} ±1"); sys.exit(1)
print(f"ok: {dur:.1f} s, 1080×1920@30, {got} LUFS")
