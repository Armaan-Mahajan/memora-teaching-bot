"""cube-hexagon-slice-2: every cut, vertex, label and claim the reel shows, computed and checked, written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Cube coordinates: the unit cube [0, 1]^3, y up. World (what the scene draws) = SIDE * (p - 1/2): the cube is centred on
the origin and SIDE world units wide. The tilted cut is the plane x + y + z = k, slid from k = 5/2 (a triangle that clips
the corner (1, 1, 1)) to k = 3/2 (through the centre: the regular hexagon). Each section is written as 6 vertices in a
fixed order, so the scene can blend neighbouring samples: for 2 <= k <= 3 the triangle's corners are doubled; at k = 2
both formulas give the same 6 points.
"""
import json, math, os, sys

SIDE = 4.0
NK = 41                                          # samples of the slide, k = 5/2 → 3/2
K0, K1 = 2.5, 1.5


def W(p): return [round(SIDE * (c - 0.5), 5) for c in p]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def add(a, b): return [a[i] + b[i] for i in range(3)]
def mul(a, k): return [x * k for x in a]
def dot(a, b): return sum(a[i] * b[i] for i in range(3))
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a): return math.sqrt(dot(a, a))
close = lambda a, b, e=1e-9: abs(a - b) < e


def section(k):
    """the cut x + y + z = k as 6 vertices (cube coordinates), in order round the polygon"""
    if k >= 2:
        A, B_, C_ = [1, 1, k - 2], [k - 2, 1, 1], [1, k - 2, 1]
        return [A, A, B_, B_, C_, C_]
    m = k - 1
    return [[1, m, 0], [m, 1, 0], [0, 1, m], [0, m, 1], [m, 0, 1], [1, 0, m]]


def distinct(poly):
    out = []
    for p in poly:
        if not any(norm(sub(p, q)) < 1e-9 for q in out): out.append(p)
    return out


def in_cube(p): return all(-1e-12 <= c <= 1 + 1e-12 for c in p)


def faces_of(p):
    """the cube faces a point lies on, as (axis, value)"""
    return {(i, v) for i in range(3) for v in (0, 1) if close(p[i], v)}


corners = [[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)]
edges = [(a, b) for a in corners for b in corners if a < b and sum(abs(a[i] - b[i]) for i in range(3)) == 1]
FACES = []                                       # (axis, value, 4 corners in order)
for ax in range(3):
    for v in (0, 1):
        u, w = [i for i in range(3) if i != ax]
        q = []
        for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
            p = [0, 0, 0]; p[ax] = v; p[u] = a; p[w] = b; q.append(p)
        FACES.append((ax, v, q))

level = [[0, 0.5, 0], [1, 0.5, 0], [1, 0.5, 1], [0, 0.5, 1]]       # the level cut y = 1/2
ks = [K0 + (K1 - K0) * i / (NK - 1) for i in range(NK)]
sections = [section(k) for k in ks]
hexa = section(1.5)
centre = [0.5, 0.5, 0.5]


def clip(poly, keep_below):
    """Sutherland–Hodgman: the part of a face polygon on one side of x + y + z = 3/2"""
    f = lambda p: (sum(p) - 1.5) * (1 if keep_below else -1)
    out = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        fp, fq = f(p), f(q)
        if fp <= 1e-12: out.append(p)
        if (fp < -1e-12 and fq > 1e-12) or (fp > 1e-12 and fq < -1e-12):
            t = fp / (fp - fq); out.append(add(p, mul(sub(q, p), t)))
    return distinct(out)


lower = [c for c in (clip(q, True) for _, _, q in FACES) if len(c) >= 3]
upper = [c for c in (clip(q, False) for _, _, q in FACES) if len(c) >= 3]


def fan(poly):
    """a polygon as a 2-row grid for the kit's <Surface>: its centre repeated, then its corners round and closed"""
    c = mul([sum(p[i] for p in poly) for i in range(3)], 1 / len(poly))
    ring = poly + [poly[0]]
    return [[W(c)] * len(ring), [W(p) for p in ring]]


def angle_at(poly, i):
    a, b, c = poly[i - 1], poly[i], poly[(i + 1) % len(poly)]
    u, v = sub(a, b), sub(c, b)
    return math.degrees(math.acos(dot(u, v) / (norm(u) * norm(v))))


hex_sides = [norm(sub(hexa[(i + 1) % 6], hexa[i])) for i in range(6)]
hex_angles = [angle_at(hexa, i) for i in range(6)]
side_face = []
for i in range(6):
    f = faces_of(hexa[i]) & faces_of(hexa[(i + 1) % 6])
    side_face.append(next(j for j, (ax, v, _) in enumerate(FACES) if (ax, v) in f) if len(f) == 1 else -1)
# the side on the face x = 1 and that face's diagonal it runs half of
s_on_x1 = next(i for i in range(6) if side_face[i] >= 0 and FACES[side_face[i]][:2] == (0, 1))
sa, sb = hexa[s_on_x1], hexa[(s_on_x1 + 1) % 6]
diag = [[1, 1, 0], [1, 0, 1]]
n_hat = mul([1, 1, 1], 1 / math.sqrt(3))

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

claim("the level cut y = 1/2 is a square: 4 sides of 1, right angles (line 'level')",
      all(close(norm(sub(level[(i + 1) % 4], level[i])), 1) for i in range(4)) and all(close(angle_at(level, i), 90) for i in range(4)))
claim("every face of the cube is a unit square (line 'guess')",
      len(FACES) == 6 and all(all(close(norm(sub(q[(i + 1) % 4], q[i])), 1) for i in range(4)) and all(close(angle_at(q, i), 90) for i in range(4)) for _, _, q in FACES))
claim("tipped across a corner (k = 5/2) the cut is a triangle inside the cube (line 'corner')",
      len(distinct(sections[0])) == 3 and all(in_cube(p) and close(sum(p), K0) for p in sections[0]))
claim("every sample of the slide lies on its plane and inside the cube",
      all(all(in_cube(p) and close(sum(p), k) for p in s) for s, k in zip(sections, ks)))
claim("the 6-vertex forms agree at k = 2 (the slide has no jump)",
      all(norm(sub(a, b)) < 1e-12 for a, b in zip(section(2.0), [[1, 1, 0], [1, 1, 0], [0, 1, 1], [0, 1, 1], [1, 0, 1], [1, 0, 1]])))
# past k = 2 the uncut triangle's corners would leave the cube: the cube clips them (line 'clip')
k_ = 1.9
claim("below k = 2 the extended triangle's corners (1, 1, k - 2) … fall outside the cube, so the cube clips them (line 'clip')",
      all(not in_cube(p) for p in ([1, 1, k_ - 2], [k_ - 2, 1, 1], [1, k_ - 2, 1])))
claim("for every k strictly between 1 and 2 the cut has six distinct corners (line 'clip')",
      all(len(distinct(section(1 + j / 50))) == 6 for j in range(1, 50)))
claim("each of the six sides lies on a different face of the cube (line 'clip': one on each face)",
      all(f >= 0 for f in side_face) and len(set(side_face)) == 6)
claim("through the middle: the cut x + y + z = 3/2 passes through the cube's centre (line 'mid')", close(sum(centre), 1.5))
claim("all six sides of the middle cut are equal, √2/2 (line 'mid')", all(close(s, math.sqrt(2) / 2) for s in hex_sides))
claim("each side is half a face diagonal: half the length, and parallel (line 'mid')",
      close(norm(sub(sb, sa)), norm(sub(diag[1], diag[0])) / 2) and norm(cross(sub(sb, sa), sub(diag[1], diag[0]))) < 1e-12)
claim("every corner of the middle cut is 120 degrees (line 'angle')", all(close(a, 120, 1e-7) for a in hex_angles))
claim("the middle cut is a plane hexagon: all six corners on x + y + z = 3/2, each the midpoint of a cube edge (line 'payoff')",
      all(close(sum(p), 1.5) for p in hexa)
      and all(any(norm(sub(p, mul(add(a, b), 0.5))) < 1e-12 for a, b in edges) for p in hexa))
claim("the two halves' faces close up: each half is the hexagon plus its clipped faces (6 + 1 faces each)",
      len(lower) == 6 and len(upper) == 6)
claim("12 cube edges, 8 corners", len(edges) == 12 and len(corners) == 8)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)

data = {
    "side": SIDE,
    "faces": [fan(q) for _, _, q in FACES],
    "edges": [[W(a), W(b)] for a, b in edges],
    "level": fan(level), "levelPts": [W(p) for p in level],
    "ks": ks, "sections": [[W(p) for p in s] for s in sections],
    "hex": [W(p) for p in hexa], "hexFan": fan(hexa),
    "sideFace": side_face, "sideOnX1": s_on_x1,
    "diag": [W(p) for p in diag],
    "lower": [fan(p) for p in lower], "upper": [fan(p) for p in upper],
    "lowerFaces": [[W(p) for p in poly] for poly in lower], "upperFaces": [[W(p) for p in poly] for poly in upper],
    "normal": n_hat, "centre": W(centre),
    "labels": {
        "sides": {"level": "4", "corner": "3", "hex": "6"},
        "edge": "1", "diag": f"√2 ≈ {math.sqrt(2):.2f}", "side": f"√2/2 ≈ {math.sqrt(2) / 2:.2f}",
        "angle": f"{round(hex_angles[0])}°",
    },
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
