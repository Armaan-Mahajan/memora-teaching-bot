"""tesseract-shadow-2: the four-dimensional cube from its coordinates, its shadow, a turn in four dimensions and Dalí's net.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

A corner is four digits (x, y, z, w), each 0 or 1: corner index b = x + 2y + 4z + 8w. Drawn centred: c = 2·digit − 1.
The shadow: a point light on the w axis at w = LW (beyond the w = 1 corners) throws each 4D point onto the 3D space
w = SW; a point at depth w lands at scale k(w) = (LW − SW) / (LW − w) times its (x, y, z). World units (y up, z toward the
viewer at the start), times S.
Animation stages are sampled here and only blended by the scene:
  "extrude": the square (z = 1, w = 1) grows a cube: the z = 0 corners slide back from their z = 1 twins (w stays 1);
  "push":    the cube grows the tesseract: the w = 0 corners move along w from their w = 1 twins (depth 1 → 0), so
             their shadow shrinks into the middle;
  "turn":    a turn in the x–w plane, 0° → 90°, then the shadow.
History and Dalí are sourced in script.json "sources" (the fact check reads them); everything else is here.
"""
import itertools, json, math, os, sys

LW, SW, S = 3.0, -1.0, 0.85           # light at w = 3, screen at w = −1 (centred units); world scale
NX, NT = 13, 19                       # samples for extrude / push, and for the turn

def bits(b): return [(b >> i) & 1 for i in range(4)]
V = list(range(16))
C4 = [[2 * d - 1 for d in bits(b)] for b in V]

def shadow(p):
    k = (LW - SW) / (LW - p[3]); return [round(S * k * p[i], 5) for i in range(3)]

def turn(p, a):
    x, y, z, w = p; return [x * math.cos(a) - w * math.sin(a), y, z, x * math.sin(a) + w * math.cos(a)]

def frame(fn): return [shadow(fn(b)) for b in V]

def extrude_at(u):
    def f(b):
        x, y, z, w = C4[b]
        return [x, y, 1 - 2 * u if z < 0 else z, 1]        # every corner at w = 1; z = 0 corners slide from z = 1
    return frame(f)

def push_at(u):
    def f(b):
        x, y, z, w = C4[b]
        return [x, y, z, 1 - 2 * u if w < 0 else w]
    return frame(f)

extrude = [extrude_at(i / (NX - 1)) for i in range(NX)]
push = [push_at(i / (NX - 1)) for i in range(NX)]
turns = [frame(lambda b, a=math.radians(90 * i / (NT - 1)): turn(C4[b], a)) for i in range(NT)]
final = turns[0]

edges = [[a, b, next(i for i in range(4) if (a ^ b) == 1 << i)] for a in V for b in V if a < b and bin(a ^ b).count("1") == 1]
squares = []
for free in itertools.combinations(range(4), 2):
    fixed = [i for i in range(4) if i not in free]
    for vals in itertools.product((0, 1), repeat=2):
        base = sum(v << f for v, f in zip(vals, fixed))
        i, j = free
        squares.append([base, base | 1 << i, base | 1 << i | 1 << j, base | 1 << j])   # in order round the square
cells = []
for axis in range(4):
    for val in (0, 1):
        vs = [b for b in V if bits(b)[axis] == val]
        faces = [q for q in squares if set(q) <= set(vs)]
        cells.append({"axis": axis, "val": val, "verts": vs, "faces": faces})

# Dalí's net (Crucifixion (Corpus Hypercubus), 1954): a column of four cubes, four more round the second from the top
NET = 0.8
net = [[0, y, 0] for y in (1.5, 0.5, -0.5, -1.5)] + [[1, 0.5, 0], [-1, 0.5, 0], [0, 0.5, 1], [0, 0.5, -1]]
net = [[round(c * NET, 5) for c in p] for p in net]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-9: abs(a - b) < e * max(1, abs(b))

claim("a square's corners: two digits, zero or one: 4 of them (line 'square')", len(set(itertools.product((0, 1), repeat=2))) == 4)
claim("a third digit gives a cube: 8 corners (line 'cube')", len(set(itertools.product((0, 1), repeat=3))) == 8)
claim("a fourth digit doubles it: 16 corners (line 'four')", len({tuple(bits(b)) for b in V}) == 16)
claim("every corner has four edges, one per digit to flip (line 'example')", all(sum(1 for e in edges if b in e[:2]) == 4 for b in V))
claim("sixteen times four is sixty-four (line 'example')", 16 * 4 == 64)
claim("each edge is counted from both ends: 64 / 2 = 32 edges (line 'twice')", len(edges) == 32 == 16 * 4 // 2)
claim("fixing two digits leaves a square: every such set of 4 corners is a 4-cycle of edges (line 'squares')",
      all(all(bin(q[i] ^ q[(i + 1) % 4]).count("1") == 1 for i in range(4)) for q in squares))
claim("six ways to pick the pair, four ways to set them: 24 distinct squares (line 'squares-n')",
      math.comb(4, 2) == 6 and len({frozenset(q) for q in squares}) == 24 == 6 * 4)
claim("fixing one digit leaves a cube: 8 corners and 6 square faces each (line 'cells')", all(len(c["verts"]) == 8 and len(c["faces"]) == 6 for c in cells))
claim("four digits, each fixed at zero or one: 8 distinct cubes (line 'cells-n')", len({frozenset(c["verts"]) for c in cells}) == 8 == 4 * 2)
claim("the counts fit together: corners − edges + squares − cubes = 0 (Euler, for a 4D solid)", 16 - 32 + 24 - 8 == 0)
k1, k0 = (LW - SW) / (LW - 1), (LW - SW) / (LW + 1)
claim("the light is down the fourth direction, beyond every corner (line 'light')", LW > 1 and SW < 1)
claim("fourth digit one is nearer the light, and its cube's shadow is the big one (line 'big')", (LW - 1) < (LW + 1) and k1 > k0)
claim("fourth digit zero's shadow is small and right in the middle: inside the big one, same centre (line 'small')",
      all(abs(c) < S * k1 for b in V if bits(b)[3] == 0 for c in final[b]) and
      all(close(sum(final[b][i] for b in V if bits(b)[3] == 0), 0, 1e-9) for i in range(3)))
claim("the big shadow is exactly twice the small one", close(k1 / k0, 2.0))
side_cells = [c for c in cells if c["axis"] != 3]
claim("the other six cubes taper between them: each has 4 corners on the big cube and 4 on the small (line 'sides')",
      len(side_cells) == 6 and all(sum(bits(b)[3] for b in c["verts"]) == 4 for c in side_cells))
claim("each squashed cube's shadow is a frustum: its outer face is twice its inner face",
      all(close(math.dist(final[q[0]], final[q[1]]) / math.dist(final[q[0] ^ 8], final[q[1] ^ 8]), 2.0) for c in side_cells
          for q in [next(f for f in c["faces"] if all(bits(b)[3] == 1 for b in f))]))
inner = [b for b in V if bits(b)[3] == 0]
side_x1 = sorted(shadow(C4[b]) for b in V if bits(b)[0] == 1)
claim("a quarter turn in four dimensions rolls the small cube out to become a side cube (line 'turn')",
      sorted(turns[-1][b] for b in inner) == side_x1)
claim("after the quarter turn the shadow is a cube inside a cube again: the same 16 points",
      sorted(turns[-1]) == sorted(final))
claim("no corner passes the lamp during the turn: |w| stays under the lamp's distance", max(abs(turn(C4[b], math.radians(a))[3]) for b in V for a in range(0, 91)) < LW - 1)
claim("the turn is a rotation: every 4D distance from the centre stays 2 (no stretching)",
      all(close(math.sqrt(sum(c * c for c in turn(C4[b], math.radians(a)))), 2.0) for b in V for a in range(0, 91, 5)))
claim("the extrude and push stages start and end where they should (square → cube → tesseract shadow)",
      extrude[-1][:8] == push[0][:8] and push[-1] == final and all(extrude[0][b] == extrude[0][b | 4] for b in V))
claim("Dalí's net: eight cubes, four in a column, four round the second from the top (line 'dali')",
      len(net) == 8 and len({tuple(p) for p in net}) == 8 and sum(1 for p in net if p[0] == 0 and p[2] == 0) == 4
      and all(close(math.dist(p, net[1]), NET) for p in net[4:]))
claim("the net is one piece: every cube shares a face with another, and none overlap",
      all(any(close(math.dist(p, q), NET) for q in net if q != p) for p in net) and
      all(math.dist(p, q) >= NET - 1e-9 for p, q in itertools.combinations(net, 2)))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
lbl = lambda b, n: "".join(str(d) for d in bits(b)[:n])
data = {
    "extrude": extrude, "push": push, "turns": turns, "final": final, "edges": edges,
    "square": next(q for q in squares if set(bits(q[0])[i] for i in ()) == set() and all(bits(b)[2] == 1 and bits(b)[3] == 1 for b in q)),
    "cells": [{"axis": c["axis"], "val": c["val"], "verts": c["verts"], "faces": c["faces"]} for c in cells],
    "net": net, "netSize": NET, "S": S, "outer": S * k1, "inner": S * k0,
    "w": [bits(b)[3] for b in V], "z": [bits(b)[2] for b in V],
    "labels": {
        "l2": [lbl(b, 2) for b in V], "l3": [lbl(b, 3) for b in V], "l4": [lbl(b, 4) for b in V],
        "corners": ["4", "8", "16"], "edges": "32", "edgeSum": "16 × 4 = 64", "edgeHalf": "64 ÷ 2 = 32",
        "squares": "24", "squareSum": "6 × 4 = 24", "cubes": "8", "cubeSum": "4 × 2 = 8",
        "near": "4th digit 1: near the light", "far": "4th digit 0: further off",
        "hinton": "Charles Howard Hinton", "hintonYear": "1888", "dali": "Salvador Dalí", "daliYear": "1954",
    },
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
