"""koch-snowflake: every shape and number the reel shows is computed here, checked, and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Plane units: the starting triangle has side 1, centre at the origin, a point at the top. Polygons go anticlockwise.
History and the coastline line are sourced in script.json "sources" (the fact check reads them); everything else is here.
"""
import json, math, os, sys
from fractions import Fraction as F

R = 1 / math.sqrt(3)                       # circumradius of the side-1 triangle
LEVELS = 5                                 # rounds drawn (3 · 4^5 = 3072 corners)
tri = [[R * math.cos(math.radians(a)), R * math.sin(math.radians(a))] for a in (90, 210, 330)]


def grow(poly, k=1.0):
    """one Koch round: each side → 4 pieces, the middle third pushed out into a triangle (k = 0: flat, k = 1: full)"""
    out = []
    n = len(poly)
    for i in range(n):
        p, q = poly[i], poly[(i + 1) % n]
        d = [q[0] - p[0], q[1] - p[1]]
        a = [p[0] + d[0] / 3, p[1] + d[1] / 3]
        b = [p[0] + 2 * d[0] / 3, p[1] + 2 * d[1] / 3]
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        L = math.hypot(*d) / 3
        nrm = [d[1] / (3 * L), -d[0] / (3 * L)]          # outward for an anticlockwise polygon
        h = k * L * math.sqrt(3) / 2
        out += [p, a, [m[0] + h * nrm[0], m[1] + h * nrm[1]], b]
    return out


def added(poly):
    """the triangles one round adds: (a, apex, b) on every side"""
    g = grow(poly); return [[g[4 * i + 1], g[4 * i + 2], g[4 * i + 3]] for i in range(len(poly))]


def perimeter(poly): return sum(math.dist(poly[i], poly[(i + 1) % len(poly)]) for i in range(len(poly)))
def area(poly): return abs(sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))) / 2
def rnd(poly): return [[round(x, 5), round(y, 5)] for x, y in poly]


levels = [tri]
for _ in range(LEVELS): levels.append(grow(levels[-1]))
flat = [grow(levels[n], 0.0) for n in range(LEVELS)]
adds = [added(levels[n]) for n in range(LEVELS)]          # adds[n]: the triangles round n + 1 adds
A0 = area(tri)

# the bottom side (corner 210° → corner 330°), measured with rulers of a third, a ninth and a twenty-seventh
def side(poly, k):
    """the points of level k's polygon that lie along the bottom side: 4^k + 1 of them"""
    m = 4 ** k; return poly[m: 2 * m + 1]
rulers = [side(levels[k], k) for k in (1, 2, 3)]

thirds = []
for i in range(3):
    p, q = tri[i], tri[(i + 1) % 3]
    for f in (1 / 3, 2 / 3): thirds.append([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])])

perim = [3 * (4 / 3) ** n for n in range(LEVELS + 1)]
ratio = [area(l) / A0 for l in levels]
p50 = F(3) * F(4, 3) ** 50
limit = 1 + F(1, 3) / (1 - F(4, 9))

data = {
    "levels": [rnd(l) for l in levels], "flat": [rnd(l) for l in flat],
    "adds": [[rnd(t) for t in a] for a in adds],
    "thirds": rnd(thirds), "rulers": [rnd(r) for r in rulers],
    "R": R, "reach": max(math.hypot(*p) for p in levels[-1]),
    "labels": {
        "side": "1",
        "edge": ["3", "4", "5⅓"] + [f"{p:.3g}" for p in perim[3:]],
        "times": "× 4/3",
        "fifty": f"{float(p50) / 1e6:.1f} million",
        "area": ["1", "+ 1/3", "+ 4/27", "+ 16/243", "+ 64/2187", "+ 256/19683"],
        "areaNow": [f"{r:.3f}" for r in ratio],
        "limit": "8/5", "limitDec": f"{float(limit):g}",
        "rulers": ["1/3", "1/9", "1/27"], "measured": [f"{(4 / 3) ** k:.2f}" for k in (1, 2, 3)],
        "koch": "Helge von Koch", "year": "1904",
    },
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-9: abs(a - b) < e * max(1, abs(b))

claim("the triangle has side 1 (line 'triangle')", all(close(math.dist(tri[i], tri[(i + 1) % 3]), 1) for i in range(3)))
claim("each round turns every side into 4 pieces of a third (line 'four')",
      all(len(levels[n + 1]) == 4 * len(levels[n]) for n in range(LEVELS))
      and all(close(math.dist(levels[1][i], levels[1][(i + 1) % 12]), 1 / 3) for i in range(12)))
claim("the edge goes from 3 to 4 (line 'example')", close(perimeter(levels[0]), 3) and close(perimeter(levels[1]), 4))
claim("round two: four thirds again, 16/3 = five and a third (line 'again-num')", close(perimeter(levels[2]), 16 / 3))
claim("every round multiplies the edge by 4/3 (line 'every')",
      all(close(perimeter(levels[n + 1]) / perimeter(levels[n]), 4 / 3) for n in range(LEVELS)))
claim("after fifty rounds the edge is over five million sides long (line 'fifty')", p50 > 5_000_000)
claim("the fifty-round label is rounded from 3·(4/3)^50", data["labels"]["fifty"] == f"{float(p50) / 1e6:.1f} million")
claim("round one adds a third of the triangle (line 'area-nums')", close(sum(area(t) for t in adds[0]) / A0, 1 / 3))
claim("round two adds four twenty-sevenths (line 'area-nums')", close(sum(area(t) for t in adds[1]) / A0, 4 / 27))
claim("each round adds 4× as many triangles, each a ninth the size (line 'area-add')",
      all(len(adds[n + 1]) == 4 * len(adds[n]) and close(area(adds[n + 1][0]), area(adds[n][0]) / 9) for n in range(LEVELS - 1)))
claim("the added areas sum to 8/5 of the triangle (line 'area-sum')", limit == F(8, 5))
claim("every drawn round's area stays under 8/5, and grows (line 'area-sum': never more)",
      all(r < 1.6 for r in ratio) and all(ratio[n + 1] > ratio[n] for n in range(LEVELS)))
claim("the drawn areas match 1 + 1/3 + 4/27 + … term by term",
      all(close(ratio[n], float(1 + sum(F(1, 3) * F(4, 9) ** j for j in range(n)))) for n in range(LEVELS + 1)))
claim("the added triangles never overlap the shape they grow from (each round's area = old + added)",
      all(close(area(levels[n + 1]), area(levels[n]) + sum(area(t) for t in adds[n])) for n in range(LEVELS)))
claim("the edge labels match the perimeters: 3, 4, 5⅓ (= 16/3), then to 3 figures",
      close(perim[0], 3) and close(perim[1], 4) and close(perim[2], 16 / 3) and data["labels"]["edge"][:3] == ["3", "4", "5⅓"])
claim("a shorter ruler measures the side longer: 4/3, 16/9, 64/27 of it (line 'coast')",
      all(close(sum(math.dist(r[i], r[i + 1]) for i in range(len(r) - 1)), (4 / 3) ** k) for k, r in zip((1, 2, 3), rulers))
      and all(close(math.dist(r[0], r[1]), 3 ** -k) for k, r in zip((1, 2, 3), rulers)))
claim("each ruler walk runs corner to corner along the bottom side",
      all(close(math.dist(r[0], tri[1]), 0, 1e-9) and close(math.dist(r[-1], tri[2]), 0, 1e-9) for r in rulers))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
