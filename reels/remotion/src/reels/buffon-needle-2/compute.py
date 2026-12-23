"""buffon-needle-2: the floor, every dropped needle and every count, computed and checked, written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Units: the gap between two lines is 1; a needle is 1/2 long. Lines sit at y = ..., -1/2, 1/2, 3/2, ...
Each drop is honest: a uniform centre and a uniform angle from one seeded generator. The seed is 1777 (the year of
Buffon's Essai d'arithmetique morale, which treats the problem), fixed before looking at any result; the script says whatever that run gives.
"""
import json, math, os, random, sys

SEED, N, L = 1777, 2000, 0.5
HX, HY = 6.0, 4.0                       # needle centres fall in |x| < 6, |y| < 4 (eight whole gaps, so no edge bias)
FLOOR = [6.25, 4.25]                    # the drawn floor: half a needle wider, so no needle hangs off it
BIG = [N, 100_000, 1_000_000]           # the same run, carried on

rng = random.Random(SEED)
def drop():
    x, y, a = rng.uniform(-HX, HX), rng.uniform(-HY, HY), rng.uniform(0, math.pi)
    dx, dy = L / 2 * math.cos(a), L / 2 * math.sin(a)
    return x, y, a, math.floor(y - dy + 0.5) != math.floor(y + dy + 0.5)

needles, cum, crossed, est = [], [], 0, {}
for i in range(1, BIG[-1] + 1):
    x, y, a, c = drop(); crossed += c
    if i <= N: needles.append([round(x, 4), round(y, 4), round(a, 4), int(c)]); cum.append(crossed)
    if i in BIG: est[i] = i / crossed
C = cum[-1]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

# P(cross): a needle at angle a reaches L sin a across the gap; averaged over every angle (midpoint quadrature)
M = 200_000
quad = sum(L * math.sin(math.pi * (k + 0.5) / M) for k in range(M)) / M
claim("a needle is half the gap long (line 'half')", L == 0.5)
claim("P(cross) by quadrature = 2L/(pi d) = 1/pi, so needles over crossings tends to pi (lines 'hook', 'payoff')",
      abs(quad - 2 * L / math.pi) < 1e-9 and abs(1 / quad - math.pi) < 1e-8)
claim("the simulated share of crossings is within 3 standard errors of 1/pi at 2,000 and at 1,000,000 needles",
      all(abs(1 / est[n] - 1 / math.pi) < 3 * math.sqrt((1 / math.pi) * (1 - 1 / math.pi) / n) for n in (N, BIG[-1])))
claim("the lines cover every gap the centres fall in (eight whole gaps)", 2 * HY == 8)
print(f"first needles cross? {[n[3] for n in needles[:8]]}; {C} of {N} cross; estimates {est}")
claim("the first needle misses; the seventh lands across a line, with about a tenth of it on the short side (lines 'one', 'two')",
      needles[0][3] == 0 and needles[6][3] == 1
      and min(abs(needles[6][1] + g * L / 2 * math.sin(needles[6][2]) + 0.5) for g in (-1, 1)) / math.sin(needles[6][2]) > 0.09 * L)
claim("659 of the 2,000 cross, and 2,000 over 659 is 3.03 (lines 'count', 'divide')", C == 659 and f"{N / C:.2f}" == "3.03")
claim("the same run at a million needles gives 3.14 (line 'payoff')", f"{est[BIG[-1]]:.2f}" == "3.14" == f"{math.pi:.2f}")
claim("at 1,000,000 needles the estimate is closer to pi than at 2,000 (line 'payoff')",
      abs(est[BIG[-1]] - math.pi) < abs(est[N] - math.pi))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data = {"L": L, "floor": FLOOR, "lines": [k + 0.5 for k in range(-4, 4)], "needles": needles, "cum": cum,
        "ruler": [[[0, -0.5], [0, 0]], [[0, 0], [0, 0.5]]],
        "labels": {"dropped": f"{N:,}", "crossed": f"{C:,}", "estimate": f"{N / C:.2f}",
                   "runs": [[f"{n:,}", f"{est[n]:.2f}"] for n in BIG], "pi": f"{math.pi:.5f}…"},
        "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
