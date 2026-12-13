"""inverse-square-light-2: a bulb, the beam through one square, and where that light lands two and three steps out.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

World units (kit/cam3d.ts, y up, z toward the viewer). The bulb is a point at B = (-SHIFT, 0, 0); the beam runs along +x.
"One step" = 1 unit. At d steps the beam's cross-section is the square x = d, |y|, |z| <= d/2 (side d): the pyramid from the
bulb through the step-one square (side 1). At d steps it is cut into d x d squares of side 1, the same size as the first.

Light is counted by solid angle (a point bulb sends the same light into every equal solid angle): the light a flat
rectangle gets is the solid angle it subtends. Closed form for a rectangle a x b centred on the axis at distance d:
Omega = 4 arcsin(a b / sqrt((a^2 + 4 d^2)(b^2 + 4 d^2))); the off-centre squares are checked by direct quadrature, an
independent method. The cameras are solved here too, so every view keeps the whole picture on the stage.
"""
import json, math, os, sys

SHIFT = 1.6
STEPS = [1, 2, 3]
GAP = 0.05                                    # drawn gap between neighbouring squares (each square shrinks by GAP/2 a side)
BULB = [-SHIFT, 0.0, 0.0]
R = lambda v: [round(x, 5) for x in v]


def at(d, y, z): return R([d - SHIFT, y, z])


def cells(d):
    """the d x d squares at d steps: each a 2 x 2 grid (rows along y, columns along z), plus its centre"""
    out = []
    for i in range(d):
        for j in range(d):
            y0, y1 = -d / 2 + i + GAP / 2, -d / 2 + i + 1 - GAP / 2
            z0, z1 = -d / 2 + j + GAP / 2, -d / 2 + j + 1 - GAP / 2
            out.append({"grid": [[at(d, y0, z0), at(d, y0, z1)], [at(d, y1, z0), at(d, y1, z1)]],
                        "c": at(d, -d / 2 + i + 0.5, -d / 2 + j + 0.5), "ij": [i, j]})
    return out


def corners(d): return [at(d, s * d / 2, u * d / 2) for s, u in ((-1, -1), (-1, 1), (1, 1), (1, -1))]


def beam(d):
    """the beam out to d steps: four triangular faces, bulb to the square's edges (degenerate 2 x 2 grids)"""
    c = corners(d)
    return [[[R(BULB), R(BULB)], [c[k], c[(k + 1) % 4]]] for k in range(4)]


# the sphere at radius 2 round the bulb, and the patch of it the beam lights
NS = 33
sphere = [[R([BULB[0] + 2 * math.cos(la) * math.cos(lo), 2 * math.sin(la), 2 * math.cos(la) * math.sin(lo)])
           for lo in [2 * math.pi * j / (NS - 1) for j in range(NS)]] for la in [-math.pi / 2 + math.pi * i / (NS - 1) for i in range(NS)]]
NP = 9
patch = []
for i in range(NP):
    row = []
    for j in range(NP):
        y, z = -1 + 2 * i / (NP - 1), -1 + 2 * j / (NP - 1)          # the step-two square (side 2), pushed out onto the sphere
        n = math.sqrt(4 + y * y + z * z); row.append(R([BULB[0] + 2 * 2 / n * 1.01, 2 * y / n * 1.01, 2 * z / n * 1.01]))
    patch.append(row)


# ── the light: solid angles ─────────────────────────────────────────────────────────────────────────────────────────
def omega_rect(a, b, d): return 4 * math.asin(a * b / math.sqrt((a * a + 4 * d * d) * (b * b + 4 * d * d)))


def omega_quad(d, y0, y1, z0, z1, n=240):
    """solid angle of the rectangle [y0, y1] x [z0, z1] at distance d by midpoint quadrature of d / r^3"""
    hy, hz = (y1 - y0) / n, (z1 - z0) / n; s = 0.0
    for i in range(n):
        y = y0 + (i + 0.5) * hy
        for j in range(n):
            z = z0 + (j + 0.5) * hz; s += d / (d * d + y * y + z * z) ** 1.5
    return s * hy * hz


total = omega_rect(1, 1, 1)                                          # the light through the first square
share2 = [omega_quad(2, -1 + i, i, -1 + j, j) / total for i in range(2) for j in range(2)]
share3 = [omega_quad(3, -1.5 + i, -0.5 + i, -1.5 + j, -0.5 + j) / total for i in range(3) for j in range(3)]

labels = {"one": "1", "quarter": "¼", "ninth": "≈ ⅑", "squares": ["1", "4", "9"], "per": ["all of it", "¼ each", "≈ ⅑ each"],
          "wide": ["1", "2"], "area": "2 × 2 = 4", "law": "1/r²"}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-6: abs(a - b) < e * max(1, abs(b))
coll = lambda a, b, c: max(abs(x) for x in [(b[1] - a[1]) * (c[0] - a[0]) - (c[1] - a[1]) * (b[0] - a[0]),
                                            (b[2] - a[2]) * (c[0] - a[0]) - (c[2] - a[2]) * (b[0] - a[0])]) < 1e-9

claim("the light through the step-one square lands exactly on the two-by-two square at step two, and three-by-three at three "
      "(each corner is on the line from the bulb through the first square's corner) (lines 'two', 'four', 'three')",
      all(coll(BULB, corners(1)[k], corners(d)[k]) for d in (2, 3) for k in range(4)))
claim("every square in the grids is the same size as the first one (side 1)",
      all(close(cl["grid"][1][0][1] - cl["grid"][0][0][1] + GAP, 1) for d in STEPS for cl in cells(d)))
claim("two steps out, the same light covers four squares (line 'four')", len(cells(2)) == 4 and close(omega_rect(2, 2, 2), total, 1e-12))
claim("each of the four gets a quarter: by quadrature, an independent method (line 'quarter')", all(abs(s - 0.25) < 1e-4 for s in share2))
claim("... and the four add up to all of it", abs(sum(share2) - 1) < 1e-4)
claim("three steps out, nine squares share it: they add up to all the light (line 'three')", len(cells(3)) == 9 and abs(sum(share3) - 1) < 1e-4)
claim("the nine share it unevenly, so the label says 'about a ninth', never exactly", max(share3) > 1 / 9 > min(share3)
      and all(abs(s - 1 / 9) < 0.03 for s in share3))
claim("twice as far, twice as wide and twice as tall (line 'wide')", close(2 / 1, 2))
claim("two times two: four times the area (line 'area')", close((2 * 2) / (1 * 1), 4))
claim("round the whole bulb it's a sphere, area 4 pi r^2: radius 2 has four times the area of radius 1 (line 'sphere')",
      close((4 * math.pi * 2 ** 2) / (4 * math.pi * 1 ** 2), 4))
claim("the same rule on the sphere: the beam's patch is the same fraction of the sphere at any radius (solid angle / 4 pi)",
      close(omega_rect(1, 1, 1) / (4 * math.pi), omega_rect(2, 2, 2) / (4 * math.pi), 1e-12))
claim("the drawn sphere has radius 2 about the bulb", all(close(math.dist(p, BULB), 2, 1e-4) for row in sphere for p in row))

# ── the cameras: each view frames what it must show, solved onto the stage ─────────────────────────────────────────
VIEWS = {
    "near": {"az": -0.75, "el": 0.30, "fov": 34, "fit": [R(BULB)] + corners(1) + corners(2)},
    "all": {"az": -0.62, "el": 0.26, "fov": 34, "fit": [R(BULB)] + corners(3)},
    "face": {"az": -1.25, "el": 0.12, "fov": 34, "fit": [R(BULB)] + corners(3)},
    "sphere": {"az": -0.5, "el": 0.35, "fov": 34, "fit": [p for row in sphere for p in row] + corners(3)},
}
BOX = (60, 700, 1020, 1300)


def basis(c):
    tanh = math.tan(math.radians(c["fov"]) / 2); dist = c["framing"] / (2 * tanh)
    d = [math.cos(c["el"]) * math.sin(c["az"]), math.sin(c["el"]), math.cos(c["el"]) * math.cos(c["az"])]
    pos = [c["target"][i] + dist * d[i] for i in range(3)]; fw = [-v for v in d]
    rl = math.hypot(fw[2], fw[0]) or 1; right = [-fw[2] / rl, 0, fw[0] / rl]
    up = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]]
    return pos, fw, right, up, dist, 495 / tanh


def project(c, p):
    pos, fw, right, up, _, f = basis(c); v = [p[i] - pos[i] for i in range(3)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3)); z = dot(v, fw)
    return [540 + f * dot(v, right) / z, 835 - f * dot(v, up) / z]


def bbox(c, pts):
    q = [project(c, p) for p in pts]
    return min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q)


CAMS = {}
for name, v in VIEWS.items():
    c = {"az": v["az"], "el": v["el"], "fov": v["fov"], "framing": 5.0, "target": [0.0, 0.0, 0.0]}
    for _ in range(200):
        x0, y0, x1, y1 = bbox(c, v["fit"]); _, _, right, up, dist, f = basis(c)
        dx = (x0 + x1) / 2 - (BOX[0] + BOX[2]) / 2; dy = (y0 + y1) / 2 - (BOX[1] + BOX[3]) / 2; k = dist / f
        c["target"] = [c["target"][i] + 0.5 * k * (dx * right[i] - dy * up[i]) for i in range(3)]
        c["framing"] *= max((x1 - x0) / (BOX[2] - BOX[0]), (y1 - y0) / (BOX[3] - BOX[1])) ** 0.5
    c["target"] = [round(x, 4) for x in c["target"]]; c["framing"] = round(c["framing"], 4); CAMS[name] = c
    x0, y0, x1, y1 = bbox(c, v["fit"])
    print(f"  camera {name:6s}: spans x {x0:5.0f}-{x1:5.0f}, y {y0:5.0f}-{y1:5.0f}")
    claim(f"camera '{name}': its subject sits on the stage and fills its width or height",
          x0 >= BOX[0] - 2 and y0 >= BOX[1] - 2 and x1 <= BOX[2] + 2 and y1 <= BOX[3] + 2 and (x1 - x0 > 900 or y1 - y0 > 580))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
print(f"  shares at step two: {[round(s, 5) for s in share2]}; step three: {[round(s, 4) for s in share3]}")
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data = {"bulb": R(BULB), "cells": {str(d): cells(d) for d in STEPS}, "beam": {str(d): beam(d) for d in STEPS},
        "edges": [[R(BULB), c] for c in corners(3)], "sphere": sphere, "patch": patch, "cams": CAMS, "labels": labels, "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
