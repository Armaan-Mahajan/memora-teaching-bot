"""galton-board-2: an ideal Galton board (every peg a fair left/right toss), computed, checked and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Plane units: one bin of the ten-row board is 1 wide; y = 0 is the floor of the bins. Time is counted in hops (peg to peg).
Between pegs a ball is in free fall: every hop has the same drop, sideways step and duration, under one constant g.
The model board: no ball-ball collisions, and a 50/50 toss at every peg (that is what the binomial law assumes).
"""
import json, math, os, random, sys
from itertools import product

ROWS, BALLS = 10, 1000
PEG_TOP, ROW_H = 8.2, 0.43
RP, RB = 0.1, 0.12                              # peg and ball radius
V = 0.5                                         # upward speed after a bounce (units per hop time)
G = 2 * (ROW_H + V)                             # so a hop of duration 1 drops exactly ROW_H
FALL0 = 0.4                                     # height the ball is let go above its first contact
UB = 0.0152                                     # height one ball adds to its bin
GAP = 0.1                                       # hops between releases
SEEDS = [20261224, 20261225]                    # today's date and the next: not picked for a pretty pile

binom = lambda n, k: math.comb(n, k) / 2 ** n
pdf = lambda x, m, s: math.exp(-((x - m) / s) ** 2 / 2) / (s * math.sqrt(2 * math.pi))
MU, SD = ROWS / 2, math.sqrt(ROWS) / 2
contact = lambda r: PEG_TOP - r * ROW_H + RP + RB
T0 = math.sqrt(2 * FALL0 / G)
fall_time = lambda y0, y1: (V + math.sqrt(V * V + 2 * G * (y0 - y1))) / G

def run(seed):
    rng = random.Random(seed)
    balls = [{"bits": "".join(rng.choice("01") for _ in range(ROWS)), "at": i * GAP} for i in range(BALLS)]
    counts = [0] * (ROWS + 1)
    for b in balls:                             # balls leave in order; the last fall is to the top of the finished layers below
        k = b["bits"].count("1"); y1 = counts[k] * UB + RB; counts[k] += 1
        b["bin"], b["land"] = k, b["at"] + T0 + (ROWS - 1) + fall_time(contact(ROWS - 1), y1)
    return balls, counts
runs = [run(s) for s in SEEDS]

def flight(bits, sx, top, rowh, rp, rb, v, end_y, per=10):
    """samples [x, y] of one ball: let go, bounce once per row, fall into its bin; equal times apart, 1/per hop"""
    g = 2 * (rowh + v); c = lambda r: top - r * rowh + rp + rb; n = len(bits); t0 = math.sqrt(2 * FALL0 / g)
    tl = (v + math.sqrt(v * v + 2 * g * (c(n - 1) - end_y))) / g; T = t0 + (n - 1) + tl; out = []; m = math.ceil(T * per)
    for i in range(m + 1):
        t = T * i / m
        if t <= t0: out.append([0.0, c(0) + FALL0 - g * t * t / 2]); continue
        r = min(n - 1, int(t - t0 + 1e-9)); u = t - t0 - r
        x = sum((1 if b == "1" else -1) for b in bits[:r]) * sx / 2
        out.append([x + (1 if bits[r] == "1" else -1) * sx / 2 * min(1, u), c(r) + v * u - g * u * u / 2])
    return out

# one ball followed down the big board: the first ball of run one, landing on the empty floor
solo_bits = runs[0][0][0]["bits"]
solo = flight(solo_bits, 1, PEG_TOP, ROW_H, RP, RB, V, RB)

# the four-row board: every route, with the slot its ball stacks into
S = {"sx": 1.9, "top": 8.1, "rowH": 0.95, "rp": 0.19, "rb": 0.27, "n": 4}
order = sorted(("".join(b) for b in product("01", repeat=4)), key=lambda b: (b.count("1"), b))
slots, routes = [0] * 5, []
for b in order:
    k = b.count("1"); y = S["rb"] + 2 * S["rb"] * slots[k]; slots[k] += 1
    routes.append({"bits": b, "bin": k, "path": flight(b, S["sx"], S["top"], S["rowH"], S["rp"], S["rb"], 0.8, y)})

# more rows, drawn on one ruler (standard deviations from the middle): bars of the exact binomial law
ZX, ZH = 1.6, 19.0                              # plane units per standard deviation; height of density 1
grow = []
for n in (4, 8, 16, 32, 64):
    sd = math.sqrt(n) / 2
    grow.append({"n": n, "w": ZX / sd, "bars": [[(k - n / 2) / sd * ZX, binom(n, k) * sd * ZH] for k in range(n + 1) if abs(k - n / 2) / sd <= 3.3]})
bell = [[z / 20 * ZX, pdf(z / 20, 0, 1) * ZH] for z in range(-66, 67)]
line = [[x / 20, BALLS * pdf(x / 20 + MU, MU, SD) * UB] for x in range(-108, 109)]

# seven adults along a bell of heights (an illustration: heights spaced evenly, no numbers read off it)
people = []
for z in range(-3, 4):
    h = (1.72 + 0.07 * z) * 2.1; w = 0.13 * h; x = z * 1.42
    body = [[x - w, 0.0], [x + w, 0.0]] + [[x + w * math.cos(a * math.pi / 12), 0.66 * h + w * math.sin(a * math.pi / 12)] for a in range(13)]
    people.append({"x": x, "h": h, "body": body, "head": [x, 0.9 * h], "r": 0.1 * h})
hump = [[z / 20 * 1.42, 4.75 + 3.6 * pdf(z / 20, 0, 1) / pdf(0, 0, 1)] for z in range(-66, 67)]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
exp = [BALLS * binom(ROWS, k) for k in range(ROWS + 1)]
tvd = lambda c: sum(abs(a - b) for a, b in zip(c, exp)) / 2 / BALLS
print("counts:", [c for _, c in runs], "expected:", [round(e, 1) for e in exp], "misplaced:", [round(tvd(c), 4) for _, c in runs])

claim("a thousand balls, ten rows of pegs (line 'drop')", all(sum(c) == 1000 for _, c in runs) and ROWS == 10)
claim("each hop drops one row in one unit of time", abs(contact(1) - (contact(0) + V - G / 2)) < 1e-12)
claim("tall in the middle, thin at the edges, in both runs (line 'result')",
      all(max(c) == c[5] and max(c[0], c[-1]) <= 5 and all(c[k] < c[k + 1] for k in range(5)) and all(c[k] > c[k + 1] for k in range(5, 10)) for _, c in runs))
claim("the line is computed from the number of rows alone: a normal curve, mean 5, sd √10/2 (line 'law')", abs(MU - 5) < 1e-12 and abs(SD - math.sqrt(2.5)) < 1e-12)
claim("that line is within 7 balls in a thousand of the exact ten-row law in every bin", max(abs(BALLS * pdf(k, MU, SD) - exp[k]) for k in range(11)) < 7)
claim("both piles fill the line, near enough: under 5% of the balls would have to move to match the law exactly (lines 'hook', 'again', 'payoff')", all(tvd(c) < 0.05 for _, c in runs))
claim("no bin in either run is more than 3 standard errors from the law", all(abs(c[k] - exp[k]) <= 3 * math.sqrt(exp[k] * (1 - binom(ROWS, k))) for _, c in runs for k in range(11)))
trials = [run(s)[1] for s in range(400)]
claim("it isn't luck: over 400 other seeds, 95% of piles are within 5% of the law", sum(tvd(c) < 0.05 for c in trials) >= 380)
claim("new bounces, every one: run two is a fresh sequence of tosses (line 'again')", [b["bits"] for b in runs[0][0]] != [b["bits"] for b in runs[1][0]])
claim("coin toss: left and right each come up 49-51% over both runs (line 'one')", abs(sum(b["bits"].count("1") for r, _ in runs for b in r) / 20000 - 0.5) < 0.01)
claim("four rows: exactly one route reaches the far left, LLLL (line 'left')", [r["bits"] for r in routes if r["bin"] == 0] == ["0000"])
claim("the middle bin: exactly six routes, each two lefts and two rights (line 'middle')", len([r for r in routes if r["bin"] == 2]) == 6 and all(r["bits"].count("0") == 2 for r in routes if r["bin"] == 2))
claim("one, four, six, four, one: sixteen routes, each with chance (1/2)^4 (line 'routes')", slots == [1, 4, 6, 4, 1] and len({r["bits"] for r in routes}) == 16)
claim("the middle gets six for every one at an edge, on average (line 'average')", binom(4, 2) / binom(4, 0) == 6)
steps = [max(abs(b[1] - a[1]) for a, b in zip(g["bars"], g["bars"][1:])) for g in grow]
errs = [max(abs(b[1] - ZH * pdf(b[0] / ZX, 0, 1)) for b in g["bars"]) / (ZH * pdf(0, 0, 1)) for g in grow]
claim("adding rows shrinks the steps between bars (line 'grow')", all(b < a for a, b in zip(steps, steps[1:])))
claim("the bars close in on the normal curve; at 64 rows within 0.5% of its peak (lines 'grow', 'name')", all(b < a for a, b in zip(errs, errs[1:])) and errs[-1] < 0.005)
claim("every route's ball ends in its own bin and slot", all(abs(r["path"][-1][0] - (r["bin"] - 2) * S["sx"]) < 1e-9 for r in routes))
claim("the followed ball ends in the bin its rights add up to", abs(solo[-1][0] - (solo_bits.count("1") - 5)) < 1e-9)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
def r4(v): return round(v, 4) if isinstance(v, float) else [r4(x) for x in v] if isinstance(v, (list, tuple)) else {k: r4(x) for k, x in v.items()} if isinstance(v, dict) else v
data = r4({
    "rows": ROWS, "balls": BALLS, "pegTop": PEG_TOP, "rowH": ROW_H, "rp": RP, "rb": RB, "v": V, "g": G, "fall0": FALL0, "t0": T0, "ub": UB,
    "runs": [{"balls": [[b["at"], b["land"], b["bin"], b["bits"]] for b in bs], "counts": c, "end": max(b["land"] for b in bs)} for bs, c in runs],
    "pegs": [[-r / 2 + k, PEG_TOP - r * ROW_H] for r in range(ROWS) for k in range(r + 1)],
    "solo": {"path": solo, "bits": solo_bits}, "line": line,
    "small": {**S, "pegs": [[(-r / 2 + k) * S["sx"], S["top"] - r * S["rowH"]] for r in range(4) for k in range(r + 1)], "routes": routes, "counts": slots,
              "labelY": [2 * S["rb"] * c + 0.35 for c in slots]},
    "grow": grow, "bell": bell, "people": people, "hump": hump, "humpBase": 4.75,
    "labels": {"balls": f"{BALLS:,}", "rows": str(ROWS), "who": "Francis Galton", "year": "1873", "variants": "12,111", "half": "50%", "L": "left", "R": "right", "total": str(len(routes))}})
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
