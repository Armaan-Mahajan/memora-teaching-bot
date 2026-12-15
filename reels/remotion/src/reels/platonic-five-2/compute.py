"""platonic-five-2: corners of regular polygons, folded and flat, and the five Platonic solids, computed, checked and
written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
World units (kit/cam3d.ts), y up, z toward the camera; every edge has length 1.
A corner (p, q): q regular p-gons around one point, hinged to each other along shared edges (a chain: face i+1 shares an
edge with face i). Folding turns every hinge by the same angle b; b = 0 is the flat fan (with a gap if the angles add to
less than 360°). The fold that closes the gap (the last face meets the first) is found numerically and checked against the
known dihedral angle of the solid it makes. Every stage is turned so the point sits at the origin, its axis points at the
camera (+z) and the gap points down (-y).
The solids are built from their textbook coordinates, scaled to edge 1, and turned so one corner matches the closed fan
face for face (checked), so the scene can grow the solid out of the corner.
"""
import json, math, os, sys
import numpy as np

PHI = (1 + 5 ** 0.5) / 2
K = 12                                       # fold stages per corner


def rot(axis, a):
    axis = np.asarray(axis, float); axis = axis / np.linalg.norm(axis)
    x, y, z = axis; c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
                     [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
                     [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


def ngon(p):
    """regular p-gon, edge 1: vertex 0 at the origin, edge to vertex 1 along +x, counter-clockwise"""
    pts, cur, ang = [np.zeros(3)], np.zeros(3), 0.0
    for _ in range(p - 1):
        cur = cur + np.array([math.cos(ang), math.sin(ang), 0.0]); pts.append(cur); ang += 2 * math.pi / p
    return np.array(pts)


def chain(p, q, b):
    """the q faces around the origin, every hinge turned by b (faces fold toward -z)"""
    alpha = (p - 2) * math.pi / p; poly = ngon(p); M = np.eye(3); faces, Ms = [], []
    for i in range(q):
        faces.append(poly @ M.T); Ms.append(M)
        u = M @ np.array([math.cos(alpha), math.sin(alpha), 0.0])
        M = rot(u, -b) @ M @ rot([0, 0, 1], alpha)
    e0 = Ms[0] @ np.array([1.0, 0, 0]); eq = Ms[-1] @ np.array([math.cos(alpha), math.sin(alpha), 0.0])
    return faces, Ms, e0, eq


def gap_angle(p, q, b):
    _, _, e0, eq = chain(p, q, b); return math.acos(max(-1, min(1, float(e0 @ eq))))


def close_fold(p, q):
    """the hinge angle that closes the gap: the first zero of the gap angle as the fold grows (scan, then golden search)"""
    xs = np.linspace(0, math.pi * 0.999, 2001); g = [gap_angle(p, q, x) for x in xs]
    i = next(i for i in range(1, len(g) - 1) if g[i] <= g[i - 1] and g[i] <= g[i + 1])
    lo, hi = xs[i - 1], xs[i + 1]; r = (5 ** 0.5 - 1) / 2
    for _ in range(200):
        a, b = hi - r * (hi - lo), lo + r * (hi - lo)
        if gap_angle(p, q, a) < gap_angle(p, q, b): hi = b
        else: lo = a
    return (lo + hi) / 2


def orient(faces, e0, eq):
    """axis → +z (the outward normals' sum), then the gap's middle → -y; the point stays at the origin"""
    n = sum(np.cross(f[1] - f[0], f[-1] - f[0]) for f in faces); n = n / np.linalg.norm(n)
    z = np.array([0.0, 0, 1]); v = np.cross(n, z); s = np.linalg.norm(v); c = float(n @ z)
    R = np.eye(3) if s < 1e-12 else rot(v, math.atan2(s, c))
    a0 = R @ e0; aq = R @ eq
    p0, pq = math.atan2(a0[1], a0[0]), math.atan2(aq[1], aq[0])
    d = (p0 - pq) % (2 * math.pi)
    if d > 2 * math.pi - 1e-6: d = 0.0
    mid = pq + d / 2
    R = rot(z, -math.pi / 2 - mid) @ R
    return [f @ R.T for f in faces], R @ e0, R @ eq


def corner(p, q, stages=True):
    alpha = (p - 2) * math.pi / p
    flat = q * alpha < 2 * math.pi - 1e-9
    bstar = close_fold(p, q) if flat else 0.0
    out = []
    for k in range(K + 1 if stages and flat else 1):
        faces, _, e0, eq = chain(p, q, bstar * k / K)
        f, a0, aq = orient(faces, e0, eq)
        out.append({"faces": f, "e0": a0, "eq": aq})
    return {"p": p, "q": q, "alpha": math.degrees(alpha), "sum": math.degrees(q * alpha), "fold": bstar, "stages": out}


# ---- the solids, from textbook coordinates
def perms(v): return [v, [v[1], v[2], v[0]], [v[2], v[0], v[1]]]
def signs(v): return [[a * sa, b * sb, c * sc] for sa in (1, -1) for sb in (1, -1) for sc in (1, -1)
                      for a, b, c in [v]]
def uniq(vs):
    out = []
    for v in vs:
        if not any(np.linalg.norm(np.array(v) - np.array(u)) < 1e-9 for u in out): out.append(v)
    return np.array(out, float)

VERTS = {
    "tetra": np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], float),
    "octa": uniq(sum([signs(v) for v in perms([1, 0, 0])], [])),
    "cube": uniq(signs([1, 1, 1])),
    "icosa": uniq(sum([signs(v) for v in perms([0, 1, PHI])], [])),
    "dodeca": uniq(signs([1, 1, 1]) + sum([signs(v) for v in perms([0, 1 / PHI, PHI])], [])),
}
TYPE = {"tetra": (3, 3), "octa": (3, 4), "icosa": (3, 5), "cube": (4, 3), "dodeca": (5, 3)}


def faces_of(V):
    """faces of a convex solid: for each direction, the vertices furthest along it (candidates: every vertex triple's plane)"""
    c = V.mean(0); V = V - c; found = []
    n = len(V)
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                nrm = np.cross(V[j] - V[i], V[k] - V[i]); l = np.linalg.norm(nrm)
                if l < 1e-9: continue
                nrm = nrm / l; d = float(nrm @ V[i])
                if d < 0: nrm, d = -nrm, -d
                if np.all(V @ nrm <= d + 1e-9):
                    on = tuple(sorted(np.where(np.abs(V @ nrm - d) < 1e-9)[0]))
                    if on not in [f[0] for f in found]: found.append((on, nrm))
    faces = []
    for on, nrm in found:
        P = V[list(on)]; m = P.mean(0); a = P[0] - m; b = np.cross(nrm, a)
        order = sorted(range(len(on)), key=lambda t: math.atan2(float((P[t] - m) @ b), float((P[t] - m) @ a)))
        faces.append([on[t] for t in order])               # counter-clockwise seen from outside
    return V, faces


def solid(name, fan):
    """the solid at edge 1, turned so that vertex 0's faces coincide with the closed fan of its type"""
    V, F = faces_of(VERTS[name])
    edge = min(np.linalg.norm(V[i] - V[j]) for i in range(len(V)) for j in range(i + 1, len(V)))
    V = V / edge
    closed = fan["stages"][-1]["faces"]
    target = np.array([v for f in closed for v in f])
    same = lambda A, B: all(min(np.linalg.norm(B - a, axis=1)) < 1e-5 for a in A) and all(min(np.linalg.norm(A - b, axis=1)) < 1e-5 for b in B)
    for mirror in (1, -1):
        W = V * np.array([mirror, 1, 1])
        out = W[0] / np.linalg.norm(W[0]); z = np.array([0.0, 0, 1])
        v = np.cross(out, z); s = np.linalg.norm(v)
        R = np.eye(3) if s < 1e-12 else rot(v, math.atan2(s, float(out @ z)))
        W = (W - W[0]) @ R.T
        nb = [j for j in range(len(W)) if abs(np.linalg.norm(W[j]) - 1) < 1e-9]
        e = closed[0][1]                                        # the fan's first edge from the point
        for j in nb:
            a = math.atan2(e[1], e[0]) - math.atan2(W[j][1], W[j][0])
            U = W @ rot(z, a).T
            inc = [f for f in F if 0 in f]
            pts = np.array([U[i] for f in inc for i in f])
            if same(pts, target):
                return {"V": U, "F": F, "corner": [F.index(f) for f in inc], "c": U.mean(0),
                        "R": float(np.linalg.norm(U - U.mean(0), axis=1).max())}
    return None


fans = {f"{p}-{q}": corner(p, q) for p, q in [(3, 3), (3, 4), (3, 5), (4, 3), (5, 3), (3, 6), (6, 3), (7, 3), (4, 4), (5, 4)]}
solids = {n: solid(n, fans[f"{TYPE[n][0]}-{TYPE[n][1]}"]) for n in TYPE}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-6: abs(a - b) < e

claim("triangles are sixty degrees, squares ninety, pentagons 108, hexagons 120 (lines 'tri', 'square', 'pent', 'hex')",
      close(fans["3-3"]["alpha"], 60) and close(fans["4-3"]["alpha"], 90) and close(fans["5-3"]["alpha"], 108) and close(fans["6-3"]["alpha"], 120))
claim("three, four or five triangles leave a gap: 180°, 240°, 300° < 360° (line 'tri')", all(fans[f"3-{q}"]["sum"] < 360 for q in (3, 4, 5)))
claim("six triangles make 360°: flat (line 'six')", close(fans["3-6"]["sum"], 360))
claim("three squares leave a gap: 270° (line 'square')", close(fans["4-3"]["sum"], 270))
claim("four squares make 360°: flat (line 'square')", close(fans["4-4"]["sum"], 360))
claim("four pentagons make 432° > 360°: they don't fit (line 'pent')", close(fans["5-4"]["sum"], 432))
claim("seven or more triangles pass 360° (line 'six': more won't fit)", all(q * 60 > 360 for q in range(7, 50)))
claim("three pentagons still fit: 324° < 360° (line 'pent')", close(fans["5-3"]["sum"], 324))
claim("three hexagons make 360°: flat (line 'hex')", close(fans["6-3"]["sum"], 360))
claim("any polygon with more sides than six: three of its angles exceed 360° (line 'bigger')",
      all(3 * (p - 2) * 180 / p > 360 for p in range(7, 1000)))
claim("four squares, or more than five triangles, or more than three of anything bigger: no gap (the full list is five)",
      [(p, q) for p in range(3, 50) for q in range(3, 50) if q * (p - 2) * 180 / p < 360 - 1e-9] == [(3, 3), (3, 4), (3, 5), (4, 3), (5, 3)])
# the fold: each corner with a gap closes (the gap goes to zero) at the solid's own dihedral angle
DIHEDRAL = {"3-3": math.acos(1 / 3), "3-4": math.acos(-1 / 3), "3-5": math.acos(-5 ** 0.5 / 3), "4-3": math.pi / 2,
            "5-3": math.acos(-1 / 5 ** 0.5)}
for k, dh in DIHEDRAL.items():
    f = fans[k]; st = f["stages"][-1]
    claim(f"corner {k}: folding closes the gap (last face meets the first) (line 'fold')", np.linalg.norm(st["e0"] - st["eq"]) < 1e-6)
    claim(f"corner {k}: it closes at the solid's dihedral angle, {math.degrees(dh):.2f}°", close(math.pi - f["fold"], dh, 1e-5))
    claim(f"corner {k}: the gap shrinks steadily as it folds",
          all(gap_angle(f["p"], f["q"], f["fold"] * (i + 1) / K) < gap_angle(f["p"], f["q"], f["fold"] * i / K) for i in range(K)))
    claim(f"corner {k}: the closed corner points at the camera (its faces lie behind the point)",
          all(v[2] <= 1e-9 for face in st["faces"] for v in face))
claim("the flat fans lie flat: every vertex on z = 0 (lines 'unfold', 'six', 'hex')",
      all(abs(v[2]) < 1e-9 for k in fans for face in fans[k]["stages"][0]["faces"] for v in face))
claim("the cube's flat corner leaves a 90° gap (line 'unfold')", close(math.degrees(gap_angle(4, 3, 0)), 90))
claim("every face keeps edge 1 through the fold (the faces are rigid)",
      all(close(np.linalg.norm(f[(i + 1) % len(f)] - f[i]), 1) for k in fans for st in fans[k]["stages"] for f in st["faces"] for i in range(len(f))))
for n, sd in solids.items():
    claim(f"{n}: built, and its corner coincides with the closed fan face for face", sd is not None)
    if sd is None: continue
    p, q = TYPE[n]
    claim(f"{n}: every face is a regular {p}-gon of edge 1 and {q} meet at every corner",
          all(len(f) == p and all(close(np.linalg.norm(sd['V'][f[i]] - sd['V'][f[(i + 1) % p]]), 1) for i in range(p)) for f in sd["F"])
          and all(sum(v in f for f in sd["F"]) == q for v in range(len(sd["V"]))))
claim("face counts: 4, 8, 20, 6, 12", [len(solids[n]["F"]) for n in ("tetra", "octa", "icosa", "cube", "dodeca")] == [4, 8, 20, 6, 12])

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)

r = lambda v: [round(float(x), 5) for x in v]
def gapwedge(st, rad=0.8, n=24):
    a0 = math.atan2(st["e0"][1], st["e0"][0]); aq = math.atan2(st["eq"][1], st["eq"][0]); d = (a0 - aq) % (2 * math.pi)
    return [[0, 0, 0]] + [[round(rad * math.cos(aq + d * i / n), 5), round(rad * math.sin(aq + d * i / n), 5), 0] for i in range(n + 1)]
fmt = lambda x: f"{x:g}"
data = {
    "fans": {k: {"p": f["p"], "q": f["q"], "stages": [[[r(v) for v in face] for face in st["faces"]] for st in f["stages"]],
                 "gap": gapwedge(f["stages"][0]) if f["sum"] < 360 - 1e-9 else None,
                 "label": f"{f['q']} × {fmt(round(f['alpha'], 1))}° = {fmt(round(f['sum'], 1))}°"} for k, f in fans.items()},
    "solids": {n: {"V": [r(v) for v in sd["V"]], "F": [[int(i) for i in f] for f in sd["F"]], "corner": [int(i) for i in sd["corner"]], "c": r(sd["c"]), "R": round(sd["R"], 5)}
               for n, sd in solids.items()},
    "labels": {"gap": f"{fmt(round(360 - fans['4-3']['sum'], 1))}° gap", "full": "360°", "less": "< 360°", "five": "5"},
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
