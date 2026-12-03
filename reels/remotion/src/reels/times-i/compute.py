"""times-i: every number the reel shows is computed here, checked, and written to data.json for Reel.tsx.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
The scene never types a coordinate or a label: it reads them from data.json, so a wrong value can't reach the screen
without failing a claim below first.
"""
import cmath, json, math, os, sys

def fmt(z: complex) -> str:
    """A complex number the way a textbook writes it: 3, -3, 3i, -1 + 3i (unicode minus for display)."""
    re, im = round(z.real, 9), round(z.imag, 9)
    re = 0.0 if re == 0 else re; im = 0.0 if im == 0 else im
    n = lambda v: str(int(v)) if float(v).is_integer() else f"{v:g}"
    ip = lambda v: ("" if abs(v) == 1 else n(abs(v))) + "i"
    if im == 0: s = n(re)
    elif re == 0: s = ("-" if im < 0 else "") + ip(im)
    else: s = f"{n(re)} {'-' if im < 0 else '+'} {ip(im)}"
    return s.replace("-", "−")

i = 1j
three = 3 + 0j
p = 3 + 1j
data = {
    "three": [three.real, three.imag],
    "flipped": [(-1 * three).real, (-1 * three).imag],
    "up": [(three * i).real, (three * i).imag],
    "upAgain": [(three * i * i).real, (three * i * i).imag],
    "p": [p.real, p.imag],
    "pTimesI": [(p * i).real, (p * i).imag],
    "labels": {"three": fmt(three), "flipped": fmt(-three), "up": fmt(three * i), "upAgain": fmt(three * i * i),
               "p": fmt(p), "pTimesI": fmt(p * i)},
    # angles (radians) the scene sweeps through; the scene rotates by these, it doesn't pick its own
    "angles": {"half": math.pi, "quarter": cmath.phase(i)},
}

claims = []
def claim(text, ok):
    claims.append({"claim": text, "ok": bool(ok)})

close = lambda a, b: abs(a - b) < 1e-12
claim("3 × (−1) = −3 (line 'flip')", close(three * -1, -3))
claim("× (−1) is a rotation by π: |e^{iπ} − (−1)| ≈ 0 (line 'half')", close(cmath.exp(1j * math.pi), -1))
claim("× i rotates by π/2 (line 'quarter')", close(cmath.phase(i), math.pi / 2))
claim("3 × i = 3i (line 'up')", close(three * i, 3j))
claim("3i × i = −3 (line 'lands')", close(three * i * i, -3))
claim("i × i = −1 (line 'so')", close(i * i, -1))
claim("(3 + i) × i = −1 + 3i (line 'any')", close(p * i, -1 + 3j))
claim("× i keeps the length: |3 + i| = |−1 + 3i|", close(abs(p), abs(p * i)))
claim("× i turns 3 + i by exactly π/2", close((cmath.phase(p * i) - cmath.phase(p)) % (2 * math.pi), math.pi / 2))
# labels match what the voiceover says
spoken = {"up": "3i", "upAgain": "−3", "pTimesI": "−1 + 3i", "p": "3 + i", "flipped": "−3"}
for k, v in spoken.items():
    claim(f"label {k} reads '{v}'", data["labels"][k] == v)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, indent=1, ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
