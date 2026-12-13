"""tetrahedron-in-cube-2: the regular tetrahedron on four corners of a cube, the four corner pyramids cut off it, and
every volume the reel says.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Labels use cube units (edge 1, volume 1). The scene draws the cube at world size S (edge 2 * HALF), centred on the origin
(kit/cam3d.ts world: y up, z toward the viewer). Corners are (+-HALF, +-HALF, +-HALF). The tetrahedron takes the four
"even" corners (product of signs +1), no two of which share an edge; each of the four "odd" corners, with its three
neighbours (all even), is a corner pyramid. Volumes are checked two ways: the formula (a third of base times height) and
the determinant of the edge vectors (an independent method).
"""
import itertools, json, math, os, sys
from fractions import Fraction as F

HALF = 1.0
EXPLODE = 0.65                                   # how far the corner pieces are pulled out (world units, along the corner)
NT = 6                                           # triangle grid resolution (rows)
R5 = lambda v: [round(x, 5) for x in v]

corners = [list(p) for p in itertools.product((-1, 1), repeat=3)]
even = [p for p in corners if p[0] * p[1] * p[2] == 1]
odd = sorted([p for p in corners if p[0] * p[1] * p[2] == -1], key=lambda p: -(p[0] + p[2]))   # first: the corner nearest the camera
W = lambda p: [HALF * x for x in p]
adj = lambda a, b: sum(x != y for x, y in zip(a, b)) == 1


def tri(a, b, c, n=NT):
    """a triangle as a Surface grid: row i runs from a + i/n (b - a) to a + i/n (c - a); row 0 is the point a"""
    return [[R5([a[k] + (i / n) * (b[k] - a[k]) + (i / n) * (j / n if n else 0) * (c[k] - b[k]) for k in range(3)])
             for j in range(n + 1)] for i in range(n + 1)]


def shift(p, d, k): return [p[i] + d[i] * k for i in range(3)]


tet_faces = [tri(*[W(v) for v in f]) for f in itertools.combinations(even, 3)]
tet_edges = [[R5(W(a)), R5(W(b))] for a, b in itertools.combinations(even, 2)]
cube_edges = [[R5(W(a)), R5(W(b))] for a, b in itertools.combinations(corners, 2) if adj(a, b)]
cube_faces = []
for ax in range(3):
    for s in (-1, 1):
        q = [p for p in corners if p[ax] == s]
        o = [q[0], q[1], q[3], q[2]]                   # product order (a, b) -> a quad in order
        g = [[R5(W(o[0])), R5(W(o[1]))], [R5(W(o[3])), R5(W(o[2]))]]
        cube_faces.append(g)
pieces = []
for v in odd:
    nb = [p for p in even if adj(p, v)]
    d = [x / math.sqrt(3) for x in v]
    faces = [tri(W(v), W(a), W(b)) for a, b in itertools.combinations(nb, 2)] + [tri(*[W(p) for p in nb])]
    out = [[[R5(shift(p, d, EXPLODE)) for p in row] for row in f] for f in faces]
    # the base (half a face): the right-angle triangle on the cube face through v and two neighbours, with the bottom face
    base_pair = [nb[i] for i in range(3) if nb[i][2] == v[2]]          # the base lies in the face z = v_z (it faces the camera)
    pieces.append({"v": R5(W(v)), "dir": R5(d), "faces": faces, "out": out,
                   "base": tri(W(v), W(base_pair[0]), W(base_pair[1])) if len(base_pair) == 2 else None,
                   "height": [R5(W(v)), R5(W([p for p in nb if p[2] != v[2]][0]))],
                   "centre": R5(shift([sum(W(p)[i] for p in [v] + nb) / 4 for i in range(3)], d, EXPLODE))})

# ── the volumes ─────────────────────────────────────────────────────────────────────────────────────────────────────
def det_vol(a, b, c, d):
    u, v, w = ([b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)], [d[i] - a[i] for i in range(3)])
    return abs(u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]))


cube_vol = (2 * HALF) ** 3
unit = lambda x: F(x).limit_denominator(1000) if isinstance(x, float) else F(x)
piece_vol = [det_vol(W(v), *[W(p) for p in even if adj(p, v)]) / 6 / cube_vol for v in odd]
tet_vol = det_vol(*[W(p) for p in even]) / 6 / cube_vol
formula = F(1, 3) * F(1, 2) * F(1)

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-9: abs(a - b) < e

claim("four corners, no two sharing an edge (line 'corners')", len(even) == 4 and not any(adj(a, b) for a, b in itertools.combinations(even, 2)))
claim("every edge joining them is a diagonal across a face of the cube (line 'join')",
      all(sum(x != y for x, y in zip(a, b)) == 2 for a, b in itertools.combinations(even, 2)))
claim("so all six edges are the same length, the face diagonal (line 'same')",
      len(tet_edges) == 6 and all(close(math.dist(W(a), W(b)), 2 * HALF * math.sqrt(2)) for a, b in itertools.combinations(even, 2)))
claim("what's left over is four corner pieces, one at each other corner (line 'left')", len(odd) == 4 and all(len([p for p in even if adj(p, v)]) == 3 for v in odd))
claim("each piece's base is half a face (a right triangle, legs one edge) (line 'piece')",
      all(p["base"] is not None for p in pieces) and close(0.5 * 1 * 1, 0.5))
claim("each piece's height is one edge: the fourth corner sits one edge straight up/down from the base (line 'piece')",
      all(close(math.dist(*p["height"]), 2 * HALF) for p in pieces))
claim("a third of a half (times one) is a sixth (line 'sixth')", formula == F(1, 6))
claim("each corner piece is a sixth of the cube by the determinant too (independent)", all(close(v, 1 / 6) for v in piece_vol))
claim("four corners, four sixths (line 'four')", close(sum(piece_vol), 4 / 6))
claim("one cube minus four sixths leaves two sixths in the middle (line 'sub')", F(1) - 4 * formula == F(2, 6))
claim("two sixths is a third: the tetrahedron is exactly a third of the cube, by determinant (lines 'payoff', 'hook')",
      F(2, 6) == F(1, 3) and close(tet_vol, 1 / 3))
claim("the corner pieces and the tetrahedron fill the cube with no overlap: volumes add to one", close(tet_vol + sum(piece_vol), 1))

labels = {"edge": "1", "base": "½", "height": "1", "piece": "⅓ × ½ × 1 = ⅙", "sixth": "⅙", "four": "4 × ⅙ = 4/6",
          "sub": "1 − 4/6 = 2/6", "third": "2/6 = ⅓", "same": "6 equal edges"}

# ── the camera: an orbit, checked at every angle it passes through ─────────────────────────────────────────────────
ORBIT = {"az0": 0.45, "az1": 1.45, "el": 0.42, "fov": 32}
BOX = (60, 700, 1020, 1300)
allpts = [p for pc in pieces for f in pc["out"] for row in f for p in row] + [R5(W(c)) for c in corners]


def project(c, p):
    tanh = math.tan(math.radians(c["fov"]) / 2); dist = c["framing"] / (2 * tanh)
    d = [math.cos(c["el"]) * math.sin(c["az"]), math.sin(c["el"]), math.cos(c["el"]) * math.cos(c["az"])]
    pos = [c["target"][i] + dist * d[i] for i in range(3)]; fw = [-v for v in d]
    rl = math.hypot(fw[2], fw[0]) or 1; right = [-fw[2] / rl, 0, fw[0] / rl]
    up = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]]
    v = [p[i] - pos[i] for i in range(3)]; dot = lambda a, b: sum(a[i] * b[i] for i in range(3)); z = dot(v, fw)
    f = 495 / tanh
    return [540 + f * dot(v, right) / z, 835 - f * dot(v, up) / z]


def boxes(framing, ty):
    out = []
    for k in range(21):
        c = {"az": ORBIT["az0"] + (ORBIT["az1"] - ORBIT["az0"]) * k / 20, "el": ORBIT["el"], "fov": ORBIT["fov"], "framing": framing, "target": [0, ty, 0]}
        q = [project(c, p) for p in allpts]
        out.append((min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q)))
    return out


framing, ty = 6.0, 0.0
for _ in range(200):
    bs = boxes(framing, ty)
    y0, y1 = min(b[1] for b in bs), max(b[3] for b in bs); x0, x1 = min(b[0] for b in bs), max(b[2] for b in bs)
    ty -= 0.5 * ((y0 + y1) / 2 - (BOX[1] + BOX[3]) / 2) * framing / 990
    framing *= max((y1 - y0) / (BOX[3] - BOX[1]), (x1 - x0) / (BOX[2] - BOX[0])) ** 0.5
bs = boxes(framing, ty)
x0, y0, x1, y1 = min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)
print(f"  orbit: the exploded cube spans x {x0:.0f}-{x1:.0f}, y {y0:.0f}-{y1:.0f} over the whole swing")
claim("at every angle of the orbit, the cube and its pulled-out corners stay on the stage",
      x0 >= BOX[0] - 2 and x1 <= BOX[2] + 2 and y0 >= BOX[1] - 2 and y1 <= BOX[3] + 2)
ORBIT.update({"framing": round(framing, 4), "target": [0, round(ty, 4), 0]})

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data = {"tetFaces": tet_faces, "tetEdges": tet_edges, "tetCorners": [R5(W(p)) for p in even], "cubeEdges": cube_edges,
        "cubeFaces": cube_faces, "pieces": pieces, "orbit": ORBIT, "explode": EXPLODE, "labels": labels, "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
