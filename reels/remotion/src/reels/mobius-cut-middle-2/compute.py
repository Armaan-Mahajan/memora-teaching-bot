"""mobius-cut-middle-2: cut a Möbius strip down the middle; what's left is one band, twice as long, with two sides.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

World units, y up (kit/cam3d.ts). The finished Möbius strip of the pilot (mobius-one-side): a ring of radius R, centre line
length L = 2πR, half-width W, with half a twist. Strip point at arc length s, across the width v (−W..W):
  c(s) = (R sin φ, 0, R cos φ), φ = s / R;   width direction w(s) = cos α · up + sin α · outward, α = π s / L
  point(s, v) = c(s) + v · w(s);   point(s + L, v) = point(s, −v)   (the half twist)
The cut runs along v = 0. What's left, v ≠ 0, is ONE band: B(s, u) = point(s, u), s in 0..2L, u in (0, W]: the side v > 0
for the first lap and, through the half twist, the side v < 0 for the second. It only closes at s = 2L.
The scene opens a small gap G at the cut (u from 0 to G), behind the scissors, then paints one face of the band.
"""
import json, math, os, sys

R, W = 2.0, 0.72
L = 2 * math.pi * R
G = 0.12                                        # the gap the cut opens (world units), so the two cut edges show
NU = 193                                        # band rows over 0..2L (row i ↔ s = 2L·i/(NU−1)); 96 per lap
NV = 4                                          # across the band
NC = 97                                         # samples of the cut line (the Möbius centre line), one lap
PAINT_UP = 0.035                                # the paint layer sits this far off the band on its painted face

def add(a, b, k=1.0): return [a[i] + k * b[i] for i in range(3)]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a): return math.sqrt(sum(x * x for x in a))
def unit(a): n = norm(a); return [x / n for x in a]
def dot(a, b): return sum(a[i] * b[i] for i in range(3))

def frame(s):
    phi = s / R
    c = [R * math.sin(phi), 0.0, R * math.cos(phi)]
    t = [math.cos(phi), 0.0, -math.sin(phi)]
    out = [math.sin(phi), 0.0, math.cos(phi)]
    a = math.pi * s / L
    w = add([0.0, math.cos(a), 0.0], out, math.sin(a))
    return c, t, w

def point(s, v): c, _, w = frame(s); return add(c, w, v)
def normal(s): _, t, w = frame(s); return unit(cross(w, t))     # the band's face normal (same at every u)

S = [2 * L * i / (NU - 1) for i in range(NU)]
def band(g): return [[point(s, g + (W - g) * j / (NV - 1)) for j in range(NV)] for s in S]
grid0, gridG = band(0.0), band(G)                # before the cut opens / after
paint = [[add(p, normal(s), PAINT_UP) for p in row] for row, s in zip(gridG, S)]
cutline = [point(L * i / (NC - 1), 0.0) for i in range(NC)]
mid = (G + W) / 2
brush = [add(point(s, mid), normal(s), PAINT_UP) for s in S]   # where the brush is, row by row

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

# the strip itself (line 'strip')
claim("the strip closes with half a twist: point(L, v) = point(0, −v) for every v",
      all(norm(sub(point(L, v), point(0, -v))) < 1e-9 for v in [-W, -W / 2, 0, W / 2, W]))
# the cut goes once round and comes back (line 'cut')
claim("the cut line (v = 0) closes after one lap: point(L, 0) = point(0, 0)", norm(sub(point(L, 0), point(0, 0))) < 1e-9)
# what's left is one piece (lines 'paint', 'lap', 'lap2')
probe = [(L * i / 50, W * j / 5) for i in range(50) for j in range(-5, 6) if j != 0]
claim("every point of the strip off the cut (v ≠ 0) lies on the one band B(s, u), u = |v|",
      all(norm(sub(point(s, v), point(s if v > 0 else s + L, abs(v)))) < 1e-9 for s, v in probe))
claim("after one lap (s = L) the band is across the cut from where it started: B(L, u) = point(0, −u) ≠ B(0, u)",
      all(norm(sub(point(L, u), point(0, -u))) < 1e-9 and norm(sub(point(L, u), point(0, u))) > 1.9 * u for u in [W / 4, W / 2, W]))
claim("the band only closes after two laps: B(2L, u) = B(0, u)", all(norm(sub(point(2 * L, u), point(0, u))) < 1e-9 for u in [G, mid, W]))
# twice as long, half as wide (line 'long')
def length(u, n=20000):
    pts = [point(2 * L * i / n, u) for i in range(n + 1)]
    return sum(norm(sub(pts[i + 1], pts[i])) for i in range(n))
ratio = length(W / 2) / L
claim(f"the band's centre line is about twice the strip's length: {ratio:.3f} × L", 1.98 < ratio < 2.03)
claim("the band is half as wide: W across, against 2W for the strip", abs((W - 0) / (2 * W) - 0.5) < 1e-12)
# two sides (line 'side'): the face normal comes back to itself after two laps (the Möbius strip's flips after one)
claim("on the strip one lap flips the face: n(L) = −n(0)", norm(add(normal(L), normal(0))) < 1e-9)
claim("on the band the face comes back after its two laps: n(2L) = n(0), so it has two faces",
      norm(sub(normal(2 * L), normal(0))) < 1e-9 and all(dot(normal(S[i]), normal(S[i + 1])) > 0.9 for i in range(NU - 1)))
# the paint never reaches the other face: it sits on the n side the whole way, so the −n side stays blue
claim("the paint layer is on the n side of the band at every row", all(dot(sub(paint[i][j], gridG[i][j]), normal(S[i])) > 0 for i in range(NU) for j in range(NV)))
# two full twists (the topic's claim; not said in the voice): the band's two edges link twice
def link(a, b):
    tot = 0.0; n, m = len(a) - 1, len(b) - 1
    for i in range(n):
        ra, da = [(a[i][k] + a[i + 1][k]) / 2 for k in range(3)], sub(a[i + 1], a[i])
        for j in range(m):
            rb, db = [(b[j][k] + b[j + 1][k]) / 2 for k in range(3)], sub(b[j + 1], b[j])
            r = sub(ra, rb); d = norm(r); tot += dot(r, cross(da, db)) / d ** 3
    return tot / (4 * math.pi)
edgeA = [point(2 * L * i / 400, W / 3) for i in range(401)]
edgeB = [point(2 * L * i / 400, 2 * W / 3) for i in range(401)]
lk = link(edgeA, edgeB)
claim(f"two full twists: the band's two edge curves link {lk:.3f} times (Gauss integral)", abs(abs(lk) - 2) < 0.05)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
r4 = lambda v: [round(x, 4) for x in v]
data = {"R": R, "W": W, "G": G, "lapRows": (NU - 1) // 2, "rows": NU,
        "grid0": [[r4(p) for p in row] for row in grid0], "gridG": [[r4(p) for p in row] for row in gridG],
        "paint": [[r4(p) for p in row] for row in paint], "cut": [r4(p) for p in cutline], "brush": [r4(p) for p in brush],
        "labels": {"guess": "2 pieces?", "lap1": "1 lap", "lap2": "2 laps: back home", "long": f"≈ {ratio:.0f}× as long", "wide": "½ as wide",
                   "pieces": "1 piece", "sides": "2 sides"},
        "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"data.json written ({NU} band rows, {NC} cut samples)")
