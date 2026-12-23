"""total-internal-reflection-2: Snell's law and the Fresnel equations at a glass-air surface, checked, written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Glass n = 1.5, air n = 1. Angles are measured from the normal (straight up). The block is a half disc of radius 1 whose
flat face is the surface y = 0: a beam aimed at the centre crosses the curved side head on, so it only bends at the top.
"""
import json, math, os, sys

N1, N2 = 1.5, 1.0
CRIT = math.degrees(math.asin(N2 / N1))
def out_angle(deg):
    x = N1 / N2 * math.sin(math.radians(deg)); return None if x > 1 else math.degrees(math.asin(x))
def reflectance(deg):
    """unpolarised Fresnel reflectance, glass to air; past the critical angle the transmitted cosine is imaginary"""
    ci = math.cos(math.radians(deg)); s2 = (N1 / N2 * math.sin(math.radians(deg))) ** 2; ct = complex(1 - s2) ** 0.5
    rs = (N1 * ci - N2 * ct) / (N1 * ci + N2 * ct); rp = (N1 * ct - N2 * ci) / (N1 * ct + N2 * ci)
    return (abs(rs) ** 2 + abs(rp) ** 2) / 2

def least_time(deg, L=1.0):
    """independent check of Snell: fix the end points, find the crossing that takes least time (golden section)"""
    a, b = math.radians(deg), math.radians(out_angle(deg)); p, q = (-L * math.sin(a), -L * math.cos(a)), (L * math.sin(b), L * math.cos(b))
    T = lambda x: N1 * math.hypot(x - p[0], p[1]) + N2 * math.hypot(q[0] - x, q[1])
    lo, hi, g = -1.0, 1.0, (math.sqrt(5) - 1) / 2
    for _ in range(100):
        c, d = hi - g * (hi - lo), lo + g * (hi - lo)
        if T(c) < T(d): hi = d
        else: lo = c
    return (lo + hi) / 2

STOPS = {"straight": 0.0, "tilt": 25.0, "forty": 40.0, "edge": CRIT, "past": 50.0}
STEP = 0.1                                      # table for the scene: the outside angle and reflectance every 0.1 degrees
table = []
for i in range(0, 601):
    d = i * STEP; o = out_angle(d); table.append([o if o is not None else -1, reflectance(d)])

# the light pipe: a slab of the same glass, the beam meeting both walls at the same angle, over and over
PIPE_DEG, HALF_H, HALF_W = 50.0, 0.62, 3.2
hop = 2 * HALF_H * math.tan(math.radians(PIPE_DEG))
pts = [[-2.5 * hop + hop * k, HALF_H if k % 2 else -HALF_H] for k in range(6)]
def wall_angle(p, q): return math.degrees(math.atan2(abs(q[0] - p[0]), abs(q[1] - p[1])))

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim(f"the critical angle for n = 1.5 glass is {CRIT:.2f} degrees: 'nearly forty-two' (line 'edge')", 41.75 < CRIT < 42)
claim("straight up goes straight out, unbent; about 4% reflects, so nearly all gets out (line 'straight')", out_angle(0) == 0 and abs(reflectance(0) - 0.04) < 1e-12)
claim("at every tilt below the critical angle, the outside angle is bigger, and more so as it tilts (line 'tilt')",
      all(out_angle(d / 10) > d / 10 for d in range(1, 418)) and all(out_angle((d + 1) / 10) - (d + 1) / 10 > out_angle(d / 10) - d / 10 for d in range(1, 417)))
claim(f"forty degrees inside comes out at {out_angle(40):.1f}: 'about seventy-five' (line 'forty')", abs(out_angle(40) - 75) < 0.5)
claim("Snell agrees with least time at 25 and 40 degrees (independent method)", all(abs(least_time(d)) < 1e-6 for d in (25, 40)))
claim("at the critical angle the outside beam lies flat along the surface: 90 degrees (line 'edge')", abs(N1 * math.sin(math.radians(CRIT)) - 1) < 1e-12)
claim("past it Snell's law has no outside angle at all (line 'past')", all(out_angle(d / 10) is None for d in range(419, 900)))
claim("past it the reflectance is exactly 1: all of the light comes back (line 'back')", all(abs(reflectance(d / 10) - 1) < 1e-12 for d in range(419, 900)))
claim("in the pipe the beam meets both walls at 50 degrees, past the critical angle, every time (lines 'hook', 'payoff')",
      all(abs(wall_angle(p, q) - PIPE_DEG) < 1e-9 for p, q in zip(pts, pts[1:])) and PIPE_DEG > CRIT)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
half = [[math.cos(-math.pi * k / 48), math.sin(-math.pi * k / 48)] for k in range(49)]
data = {"crit": CRIT, "stops": STOPS, "step": STEP, "table": [[round(a, 4), round(r, 5)] for a, r in table], "half": [[round(x, 5), round(y, 5)] for x, y in half],
        "pipe": {"pts": pts, "h": HALF_H, "w": HALF_W, "deg": PIPE_DEG},
        "labels": {"inside": "inside", "outside": "outside", "glass": "glass", "air": "air", "pipe": f"{PIPE_DEG:.0f}°", "crit": f"critical angle {CRIT:.1f}°", "none": "none", "all": "100% reflected"}, "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
