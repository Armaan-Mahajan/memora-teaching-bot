"""mobius-one-side: the strip, its build-up and the pen's path, computed and checked, written to data.json for Reel.tsx.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

World units, y up (kit/cam3d.ts). A strip of length L = 2πR and half-width W. The build-up is a list of stages: first a
half twist (tw 0 → 1) while the strip is straight, then the bend (b 0 → 1) that closes it into a ring of radius R. The
scene blends neighbouring stages; it never computes a vertex itself.

Strip point at arc length s (0..L) across the width v (−W..W), stage (tw, b):
  centre c(s): straight along x for b = 0; for b > 0 an arc of angle 2πb (radius ρ = L / 2πb), front at s = L/2
  width direction: cos α · up + sin α · outward, α = π · tw · s / L   (half a turn over the strip's length)
The finished strip (tw = b = 1) is the Möbius strip: the end s = L meets the start s = 0 with v flipped.
The pen walks the centre line from the front, two loops; its side of the paper is the unit normal n = width × tangent.
"""
import json, math, os, sys

R, W = 2.0, 0.6
L = 2 * math.pi * R
NU, NV = 97, 5                                  # grid: points along the strip × across it
TW = [k / 5 for k in range(6)]                  # twist stages (straight strip)
BEND = [k / 15 for k in range(1, 16)]           # bend stages (fully twisted)
NP = 241                                        # pen samples over two loops (u 0 → 4π)

def add(a, b, k=1.0): return [a[i] + k * b[i] for i in range(3)]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a): return math.sqrt(sum(x * x for x in a))
def unit(a): n = norm(a); return [x / n for x in a]
def dot(a, b): return sum(a[i] * b[i] for i in range(3))

def frame(s, tw, b):
    """centre, tangent, width direction at arc length s (s may run past L for the pen's second loop)."""
    if b == 0:
        c, t, out = [s - L / 2, 0.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0]
    else:
        rho = L / (2 * math.pi * b); phi = (s - L / 2) / rho
        c = [rho * math.sin(phi), 0.0, rho * math.cos(phi) - rho + R * b]
        t, out = [math.cos(phi), 0.0, -math.sin(phi)], [math.sin(phi), 0.0, math.cos(phi)]
    a = math.pi * tw * s / L
    w = add([0.0, math.cos(a), 0.0], out, math.sin(a))
    return c, t, w

def point(s, v, tw, b):
    c, _, w = frame(s, tw, b); return add(c, w, v)

def grid(tw, b):
    return [[point(L * i / (NU - 1), -W + 2 * W * j / (NV - 1), tw, b) for j in range(NV)] for i in range(NU)]

stages = [{"tw": tw, "b": 0.0} for tw in TW] + [{"tw": 1.0, "b": b} for b in BEND]
grids = [grid(st["tw"], st["b"]) for st in stages]

# the pen: from the front of the finished strip (s = L/2), round twice; side = n = width × tangent (up at the start)
pen = []
for k in range(NP):
    s = L / 2 + 2 * L * k / (NP - 1)
    c, t, w = frame(s, 1.0, 1.0)
    pen.append(c + unit(cross(w, t)))
HALF = (NP - 1) // 2                            # samples per loop

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

# the strip is paper: every stage keeps the centre line's length (no stretching while it twists and bends)
def centre_len(st):
    pts = [frame(L * i / 4000, st["tw"], st["b"])[0] for i in range(4001)]
    return sum(norm(sub(pts[i + 1], pts[i])) for i in range(4000))
claim("every build-up stage keeps the centre line at length 2πR (line 'join')", all(abs(centre_len(st) - L) < 1e-6 * L for st in stages))
# taped with half a twist: the far end meets the near end with the width flipped (line 'join')
fin = grids[-1]
claim("the finished strip closes with a flip: end (s = L, v) meets start (s = 0, −v)",
      max(norm(sub(fin[-1][j], fin[0][NV - 1 - j])) for j in range(NV)) < 1e-9)
claim("one edge: following the edge v = +W once round lands on the edge v = −W", norm(sub(point(L, W, 1, 1), point(0, -W, 1, 1))) < 1e-9)
# the pen (lines 'walk', 'back', 'again', 'never', 'why', 'twice')
pos = lambda k: pen[k][:3]; nrm = lambda k: pen[k][3:]
claim("the pen starts on the top face (n = up at the front)", norm(sub(nrm(0), [0, 1, 0])) < 1e-9)
claim("after one loop the pen is back at the start (line 'back')", norm(sub(pos(HALF), pos(0))) < 1e-9)
claim("... on the other face: n(u + 2π) = −n(u) (line 'back')", norm(add(nrm(HALF), nrm(0))) < 1e-9)
claim("after two loops it is home on the face it started on: n(u + 4π) = n(u) (line 'again')",
      norm(sub(pos(NP - 1), pos(0))) < 1e-9 and norm(sub(nrm(NP - 1), nrm(0))) < 1e-9)
claim("every point of the line is drawn on both faces: loop two passes each spot with the opposite normal (line 'never')",
      all(norm(sub(pos(k), pos(k + HALF))) < 1e-9 and norm(add(nrm(k), nrm(k + HALF))) < 1e-9 for k in range(HALF + 1)))
claim("the normal is never zero and turns smoothly (no jump hides a flip)",
      all(abs(norm(nrm(k)) - 1) < 1e-9 for k in range(NP)) and all(dot(nrm(k), nrm(k + 1)) > 0.9 for k in range(NP - 1)))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
r4 = lambda v: [round(x, 4) for x in v]
data = {"R": R, "W": W, "L": round(L, 6), "loopSamples": HALF, "stages": stages, "twistStages": len(TW),
        "grids": [[[r4(p) for p in row] for row in g] for g in grids], "pen": [r4(p) for p in pen], "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"data.json written ({len(stages)} stages, {NP} pen samples)")
