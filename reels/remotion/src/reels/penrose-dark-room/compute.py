"""penrose-dark-room: the mirrored room, every ray and every dark region, traced and checked, written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

The room (plane units, y up) lies on its side: a half-ellipse at the left end, another at the right, foci on the mouths.
  right end: (x - H)²/B² + y²/A² = 1, x ≥ H      foci (H, ±C), C² = A² - B²      (left end: mirror image)
  middle: |x| ≤ H, |y| ≤ C - E                    joins the two ends through the gaps BETWEEN each end's foci
  four nooks: G ≤ |x| ≤ H, C ≤ |y| ≤ A            each opens into its end OUTSIDE the foci
A simplified version of Penrose's 1958 room: same half-ellipses and foci, straight-walled nooks.
Mirrors are perfect and the lamp is a point.
"""
import json, math, os, sys
from multiprocessing import Pool

A, B, H, G, E = 1.0, 0.72, 0.46, 0.05, 0.05
C = math.sqrt(A * A - B * B)
M = C - E                                     # half-height of the middle
EPS = 1e-9

# ── walls: straight pieces (p, q) and the two half-ellipses ──────────────────────────────────────────────────────────
segs = [((-H, s * M), (H, s * M)) for s in (1, -1)]
for sx in (1, -1):
    for sy in (1, -1):
        segs += [((sx * H, sy * M), (sx * H, sy * C)), ((sx * H, sy * C), (sx * G, sy * C)),
                 ((sx * G, sy * C), (sx * G, sy * A)), ((sx * G, sy * A), (sx * H, sy * A))]


def hit(p, d):
    """nearest wall along the ray: (distance, unit normal, is it an ellipse?)"""
    best = (math.inf, None, False)
    for (ax, ay), (bx, by) in segs:
        ex, ey = bx - ax, by - ay
        den = d[0] * ey - d[1] * ex
        if abs(den) < 1e-14: continue
        t = ((ax - p[0]) * ey - (ay - p[1]) * ex) / den
        u = ((ax - p[0]) * d[1] - (ay - p[1]) * d[0]) / den
        if t > EPS and -1e-12 <= u <= 1 + 1e-12 and t < best[0]:
            L = math.hypot(ex, ey); best = (t, (-ey / L, ex / L), False)
    for s in (1, -1):
        px = p[0] - s * H
        a = d[0] ** 2 / B ** 2 + d[1] ** 2 / A ** 2
        b = 2 * (px * d[0] / B ** 2 + p[1] * d[1] / A ** 2)
        c = px * px / B ** 2 + p[1] ** 2 / A ** 2 - 1
        disc = b * b - 4 * a * c
        if disc < 0: continue
        for t in ((-b - math.sqrt(disc)) / (2 * a), (-b + math.sqrt(disc)) / (2 * a)):
            x, y = px + t * d[0], p[1] + t * d[1]
            if t > EPS and s * x >= -1e-12 and t < best[0]:
                n = (x / B ** 2, y / A ** 2); L = math.hypot(*n); best = (t, (n[0] / L, n[1] / L), True)
    return best


def trace(p, ang, bounces):
    d = (math.cos(ang), math.sin(ang)); pts = [p]; arcs = 0
    for _ in range(bounces):
        t, n, arc = hit(p, d)
        if n is None: break
        p = (p[0] + t * d[0], p[1] + t * d[1]); k = 2 * (d[0] * n[0] + d[1] * n[1])
        d = (d[0] - k * n[0], d[1] - k * n[1]); L = math.hypot(*d); d = (d[0] / L, d[1] / L)
        pts.append(p); arcs += arc
    return pts, arcs


def region(x, y):
    """which part of the room a point is in (None: outside, or within a hair of a wall)"""
    m = 1e-6
    if abs(x) <= H and abs(y) < M - m: return "middle"
    if G + m < abs(x) <= H and C + m < abs(y) < A - m: return ("L" if x < 0 else "R") + ("T" if y > 0 else "B")
    if abs(x) > H and (abs(x) - H) ** 2 / B ** 2 + y * y / A ** 2 < 1 - m: return "domeL" if x < 0 else "domeR"
    return None


REGIONS = ["middle", "domeL", "domeR", "LT", "LB", "RT", "RB"]
NOOKS = REGIONS[3:]
CELL = 0.03


def lit(lamp, rays, bounces):
    """regions the light enters, and the grid cells it crosses (sampled along every ray)"""
    seen, cells = set(), set()
    for i in range(rays):
        pts, _ = trace(lamp, 2 * math.pi * (i + 0.5) / rays + 1e-4, bounces)
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b); n = max(2, int(L / (CELL / 2)))
            for k in range(1, n):
                x, y = a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
                r = region(x, y)
                if r: seen.add(r); cells.add((math.floor(x / CELL), math.floor(y / CELL)))
    return seen, cells


def coverage(cells, parts):
    """share of the grid cells wholly inside these parts that the light crossed"""
    tot = got = 0
    for i in range(-60, 60):
        for j in range(-60, 60):
            cs = [region((i + u) * CELL, (j + v) * CELL) for u in (0.02, 0.98) for v in (0.02, 0.98)]
            if all(c in parts for c in cs): tot += 1; got += (i, j) in cells
    return got / tot


LAMPS = {"middle": (0.0, 0.0), "nook": (-(H + G) / 2 - 0.02, (A + C) / 2), "dome": (-H - 0.42, 0.12)}
LIT = {"middle": {"middle", "domeL", "domeR"}, "nook": {"domeL", "LT", "LB"},
       "dome": {"middle", "domeL", "domeR", "LT", "LB"}}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

claim("the marked points are the foci: distances from them to any point of the end wall add up to 2A (line 'ellipse')",
      all(abs(math.dist((B * math.cos(a), A * math.sin(a)), (0, C)) + math.dist((B * math.cos(a), A * math.sin(a)), (0, -C)) - 2 * A) < 1e-9
          for a in [math.radians(k) for k in range(-90, 91, 3)]))

# the rule, on its own: light entering the right end between the foci leaves between them; outside stays outside
def exits(y0, ang):
    """enter the right end at (H, y0) heading right; return (bounces, the y where it comes back to the mouth line)"""
    p, d, n = (H, y0), (math.cos(ang), math.sin(ang)), 0
    while True:
        t = (H - p[0]) / d[0] if d[0] < 0 else math.inf
        px = p[0] - H; a = d[0] ** 2 / B ** 2 + d[1] ** 2 / A ** 2; b = 2 * (px * d[0] / B ** 2 + p[1] * d[1] / A ** 2)
        c = px * px / B ** 2 + p[1] ** 2 / A ** 2 - 1; te = (-b + math.sqrt(max(0, b * b - 4 * a * c))) / (2 * a)
        if t <= te + 1e-12: return n, p[1] + t * d[1]
        p = (p[0] + te * d[0], p[1] + te * d[1]); nx, ny = (p[0] - H) / B ** 2, p[1] / A ** 2; L = math.hypot(nx, ny)
        k = 2 * (d[0] * nx + d[1] * ny) / L; d = (d[0] - k * nx / L, d[1] - k * ny / L); n += 1

inside = [exits(C * (2 * i / 200 - 1), math.radians(a)) for i in range(1, 200) for a in range(-88, 89, 2)]
outside = [exits(s * (C + (A - C) * i / 40), math.radians(a)) for s in (1, -1) for i in range(1, 40) for a in range(-88, 89, 2)]
claim(f"light that comes in between the foci goes back out between them: {len(inside)} rays (line 'rule')",
      all(abs(y) < C + 1e-9 for _, y in inside))
claim(f"light that comes in outside the foci goes back out outside them: {len(outside)} rays (line 'nook')",
      all(abs(y) > C - 1e-9 for _, y in outside))
claim("the nooks open outside the foci, the middle between them (line 'trap')", M < C and C <= C < A)

RAYS, BOUNCES = 1200, 80
def lit_lamp(p): return lit(p, RAYS, BOUNCES)
def dark_from(p): return set(REGIONS) - lit(p, 120, 30)[0]
grid = [(x * 0.08 + 0.013, y * 0.08 + 0.017) for x in range(-16, 17) for y in range(-14, 15)]
grid = [p for p in grid if region(*p)]
with Pool() as pool:
    traced = pool.map(lit_lamp, LAMPS.values()); dark = pool.map(dark_from, grid, chunksize=8)

cov = {}
for name, (seen, cells) in zip(LAMPS, traced):
    cov[name] = coverage(cells, LIT[name])
    claim(f"lamp '{name}': light enters exactly {sorted(LIT[name])}, {RAYS:,} rays × {BOUNCES} bounces", seen == LIT[name])
    claim(f"lamp '{name}': every part shown lit is crossed by light ({cov[name]:.1%} of its grid cells)", cov[name] > 0.99)
claim("four nooks are dark from the middle (line 'fail')", len(set(NOOKS) - LIT["middle"]) == 4)
claim("from a nook, the middle is dark (line 'nook')", "middle" not in LIT["nook"])
claim("from the left end, the far two nooks are dark (line 'dome')", set(NOOKS) - LIT["dome"] == {"RT", "RB"})

# wherever it stands: a grid of lamps over the whole room
claim(f"wherever it stands, at least two nooks stay dark: {len(grid)} lamp positions (line 'payoff', title, reveal)",
      all(len(d & set(NOOKS)) >= 2 for d in dark) and {region(*p) for p in grid} == set(REGIONS))

# ── the pictures ─────────────────────────────────────────────────────────────────────────────────────────────────────
rnd = lambda pts: [[round(x, 4), round(y, 4)] for x, y in pts]
arc = lambda s, n=48: [(s * (H + B * math.cos(t)), A * math.sin(t)) for t in [math.pi / 2 - math.pi * k / n for k in range(n + 1)]]
ghost = [(H - B * math.cos(t), A * math.sin(t)) for t in [math.pi / 2 - math.pi * k / 48 for k in range(49)]]
nook = lambda sx, sy: [(sx * G, sy * C), (sx * H, sy * C), (sx * H, sy * A), (sx * G, sy * A)]
parts = {"middle": [(-H, -M), (H, -M), (H, M), (-H, M)], "domeL": arc(-1), "domeR": arc(1),
         "LT": nook(-1, 1), "LB": nook(-1, -1), "RT": nook(1, 1), "RB": nook(1, -1)}

# the lamps' rays, as polylines
NR, NB = 96, 14
rays = {k: [rnd(trace(p, 2 * math.pi * (i + 0.5) / NR + 0.003, NB)[0]) for i in range(NR)] for k, p in LAMPS.items()}

# the rule's demonstration: seven rays through the right end's gap, one bounce each, back out through the gap
demo = []
for y0, a in ((-0.52, 38), (-0.38, 52), (-0.2, 20), (0.0, -34), (0.2, 44), (0.4, -14), (0.54, -46)):
    an = math.radians(a); pts, arcs = trace((H, y0), an, 1)
    n, y1 = exits(y0, an)
    back = (H - 2 * 0.0, y1)
    pre = (H - 0.34, y0 - 0.34 * math.tan(an))
    q, yq = pts[1], y1
    sl = (back[1] - q[1]) / (back[0] - q[0]); post = (H - 0.34, back[1] - 0.34 * sl)
    clip = lambda p: p if abs(p[1]) < M else (H + (p[0] - H) * (math.copysign(M, p[1]) - (y0 if p is pre else y1)) / (p[1] - (y0 if p is pre else y1)), math.copysign(M, p[1]))
    demo.append({"pts": rnd([clip(pre), (H, y0), q, back, clip(post)]), "n": n, "in": y0, "out": y1})
claim("each demonstration ray bounces once and comes back between the foci (line 'rule')",
      all(d["n"] == 1 and abs(d["in"]) < C and abs(d["out"]) < C for d in demo))

data = {"A": A, "B": B, "C": C, "H": H, "G": G, "M": M,
        "parts": {k: rnd(v) for k, v in parts.items()}, "segs": [rnd(s) for s in segs],
        "arcs": [rnd(arc(-1)), rnd(arc(1))], "ghost": rnd(ghost),
        "foci": [[s * H, t * C] for s in (1, -1) for t in (1, -1)],
        "lamps": {k: list(v) for k, v in LAMPS.items()}, "lit": {k: sorted(v) for k, v in LIT.items()},
        "rays": rays, "demo": [d["pts"] for d in demo],
        "centres": {k: [sum(p[0] for p in parts[k]) / 4, sum(p[1] for p in parts[k]) / 4] for k in NOOKS + ["middle"]},
        "labels": {"dark": "dark", "focus": "focus", "lamp": "lamp", "in": "in and out"}}

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed: print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
