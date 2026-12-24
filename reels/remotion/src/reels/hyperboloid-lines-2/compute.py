"""hyperboloid-lines-2: every point and number the reel shows, checked, then written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
World units: y is the tower's axis. The finished surface is x² + z² − y² = 1 (the topic's x² + y² − z² = 1 with the axis
drawn upright), cut off at the two rings. The sticks are rigid: twisting the top ring makes them lean, so the rings move
closer together while every stick keeps its length.
"""
import json, math, os, sys

N = 20                                  # sticks in one set
H = 1.6                                 # half the finished height
R = math.sqrt(1 + H * H)                # ring radius: the ring lies on the surface
PHI = 2 * math.acos(1 / R)              # the finished twist: the waist R cos(φ/2) comes out at 1
L = math.hypot(2 * H, 2 * R * math.sin(PHI / 2))      # stick length, fixed
M = 40                                  # twist stages 0 … M
PICK = 3                                # the stick followed from above
RING_N = 72


def height(phi): return math.sqrt(L * L - (2 * R * math.sin(phi / 2)) ** 2)
def on(r, a, y): return [r * math.cos(a), y, r * math.sin(a)]
def circle(r, y): return [on(r, 2 * math.pi * i / RING_N, y) for i in range(RING_N + 1)]
def at(s, k): return [s[0][i] + (s[1][i] - s[0][i]) * k for i in range(3)]
def rad(p): return math.hypot(p[0], p[2])


def sticks(phi, sign=1):
    """bottom end fixed at angle a, top end turned by φ (sign −1: the second set, leaning the other way)"""
    h = height(phi) / 2
    out = []
    for j in range(N):
        a = 2 * math.pi * j / N
        out.append([on(R, a, -h), on(R, a + sign * phi, h)])
    return out


stages = []
for m in range(M + 1):
    phi = PHI * m / M
    h = height(phi) / 2
    w = R * math.cos(phi / 2)
    stages.append({"sticks": sticks(phi), "h": h, "waist": w, "label": f"{w:.2f}",
                   "top": circle(R, h), "bottom": circle(R, -h), "mid": circle(w, 0)})

final = stages[-1]
second = sticks(PHI, -1)
pick = final["sticks"][PICK]
mid = at(pick, 0.5)

rows, cols = 33, 73
surface = [[on(math.sqrt(1 + y * y), 2 * math.pi * c / (cols - 1), y) for c in range(cols)]
           for y in (-H + 2 * H * r / (rows - 1) for r in range(rows))]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-9: abs(a - b) < e
KS = [i / 200 for i in range(201)]
f = lambda p: p[0] ** 2 + p[2] ** 2 - p[1] ** 2

claim("the sticks start upright: both ends at the same angle (line 'ask')",
      all(close(s[0][0], s[1][0]) and close(s[0][2], s[1][2]) for s in stages[0]["sticks"]))
claim("no stick bends or stretches: every stick is a straight segment of the same length at every stage (line 'twist')",
      all(close(math.dist(*s), L) for st in stages for s in st["sticks"]))
claim("both ends stay on the rings at every stage", all(close(rad(p), R) for st in stages for s in st["sticks"] for p in s))
claim("twisting pulls the middle in, more at every stage (line 'twist')",
      all(stages[i + 1]["waist"] < stages[i]["waist"] for i in range(M)))
claim("the drawn waist ring is where the sticks' middles are, at every stage",
      all(close(rad(at(s, 0.5)), st["waist"]) for st in stages for s in st["sticks"]))
claim("from above, each stick is a chord: its ends on the circle, everything between them inside it (line 'above')",
      all(rad(at(s, k)) < R - 1e-9 for s in final["sticks"] for k in KS[1:-1]))
claim("the middle of a stick is its closest point to the centre line (line 'middle')",
      all(min(KS, key=lambda k: rad(at(s, k))) == 0.5 for s in final["sticks"]))
claim("the waist radius is 1, the ring radius √(1 + H²)", close(final["waist"], 1) and close(rad(mid), 1))
claim("every point of every stick lies on x² + z² − y² = 1", all(close(f(at(s, k)), 1) for s in final["sticks"] for k in KS))
claim("the second set lies on the same surface, with the same waist (line 'other')",
      all(close(f(at(s, k)), 1) for s in second for k in KS) and all(close(rad(at(s, 0.5)), 1) for s in second))
claim("the second set leans the other way: mirrored directions round the axis (line 'other')",
      all(close((a[0][0] * a[1][2] - a[0][2] * a[1][0]), -(b[0][0] * b[1][2] - b[0][2] * b[1][0]))
          for a, b in zip(final["sticks"], second)))
claim("the second set uses the same sticks (same length)", all(close(math.dist(*s), L) for s in second))
claim("the outline really curves: the surface's radius at half height is not the straight-line average of waist and ring",
      math.sqrt(1 + (H / 2) ** 2) < (1 + R) / 2 - 0.05)
claim("the surface drawn is the same hyperboloid", all(close(f(p), 1) for r in surface for p in r))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)


def rnd(o):
    if isinstance(o, float): return round(o, 4)
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    if isinstance(o, list): return [rnd(v) for v in o]
    return o


data = rnd({"stages": stages, "second": second, "surface": surface, "pick": PICK, "mid": mid, "centre": [0.0, mid[1], 0.0],
            "R": R, "H": H, "end": pick[1], "endCentre": [0.0, pick[1][1], 0.0],
            "labels": {"ring": f"{R:.2f}"}, "claims": claims})
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as fh:
    json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; ring {R:.3f}, waist 1, twist {math.degrees(PHI):.1f} deg, stick {L:.3f}; wrote data.json")
