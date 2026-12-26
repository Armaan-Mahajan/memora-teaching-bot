"""prime-spirals-44-2: the number n sits n steps out, turned n radians. Every position, count and label is made here.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
The scene places n at (n / R) · (cos n, sin n), where R is the number at the edge of the picture, so it only zooms.
"""
import json, math, os, sys

N = 5000                                   # numbers drawn
STEP, START = 44, 7                        # the arm followed in the voice: 7, 51, 95, …
TAU = 2 * math.pi


def sieve(n):
    ok = [False, False] + [True] * (n - 1)
    for i in range(2, int(n ** 0.5) + 1):
        if ok[i]: ok[i * i::i] = [False] * len(ok[i * i::i])
    return [i for i in range(n + 1) if ok[i]]


primes = sieve(N)
unit = [[math.cos(n), math.sin(n)] for n in range(N + 1)]
kind = ["even" if r % 2 == 0 else "eleven" if r % 11 == 0 else "prime" for r in range(STEP)]
arms = [list(range(r if r else STEP, N + 1, STEP)) for r in range(STEP)]
turns = int(STEP // TAU); over = math.degrees(STEP - turns * TAU)


def pos(n): return (n * math.cos(n), n * math.sin(n))
def curve(a, b, step=0.08):
    """the curve through every number from a to b: t steps out at t radians, as [t, cos t, sin t]"""
    k = math.ceil((b - a) / step); return [[a + (b - a) * i / k, math.cos(a + (b - a) * i / k), math.sin(a + (b - a) * i / k)] for i in range(k + 1)]


claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

claim(f"every dot in the hook is prime: {len(primes)} primes up to {N}, each checked by trial division (line 'hook')",
      all(p > 1 and all(p % d for d in range(2, int(p ** 0.5) + 1)) for p in primes) and len(primes) == 669)
claim("7 sits 7 steps out, turned 7 radians (line 'rule')", abs(math.hypot(*pos(7)) - 7) < 1e-12 and abs(math.atan2(pos(7)[1], pos(7)[0]) - (7 - TAU)) < 1e-12)
claim("44 radians is seven full turns and about one degree: %.3f° over (lines 'turn', 'degree')" % over, turns == 7 and 0.95 < over < 1.05)


def nearest(n):
    """the closest other whole number on the picture, searched over every number (n itself out)"""
    x, y = pos(n); return min((m for m in range(1, N + 1) if m != n), key=lambda m: (x - pos(m)[0]) ** 2 + (y - pos(m)[1]) ** 2)


sample = list(range(300, N - STEP, 37))
claim(f"the eye joins n to n ± 44: from 300 out, that is each number's nearest neighbour ({len(sample)} tested against all {N}) (line 'arms')",
      all(abs(nearest(n) - n) == STEP for n in sample))
claim("so all the whole numbers make 44 arms, one per remainder, with every number on exactly one (line 'arms')",
      len(arms) == 44 and sorted(n for a in arms for n in a) == list(range(1, N + 1)))
ang = [math.degrees(START + STEP * k) % 360 for k in range(3)]
claim("7, 51, 95 nearly line up: each one is about a degree further round, %.1f°, %.1f°, %.1f° (line 'arm')" % tuple(ang),
      all(abs(ang[k + 1] - ang[k] - over) < 1e-9 for k in range(2)) and ang[2] - ang[0] < 2.1)
off = [p for p in primes if kind[p % STEP] != "prime"]
claim(f"the only primes on an even arm or a multiple-of-eleven arm are {off}: past eleven there are none (line 'skip')", off == [2, 11])
claim("the even arms hold only even numbers; the two other skipped arms hold only multiples of eleven (line 'skip')",
      all(n % 2 == 0 for r in range(STEP) if kind[r] == "even" for n in arms[r])
      and kind.count("eleven") == 2 and all(n % 11 == 0 for r in range(STEP) if kind[r] == "eleven" for n in arms[r]))
left = [r for r in range(STEP) if kind[r] == "prime"]
claim("20 arms are left, and primes turn up on every one of them (line 'payoff')",
      len(left) == 20 and all(any(p % STEP == r for p in primes) for r in left) and all(math.gcd(r, STEP) == 1 for r in left))

for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims): print("claims failed; data.json not written"); sys.exit(1)
r5 = lambda v: [round(x, 5) for x in v]
data = {
    "N": N, "step": STEP, "start": START, "unit": [r5(u) for u in unit], "primes": primes, "arms": arms, "kind": kind,
    "toSeven": [r5(p) for p in curve(0.0, START)], "sweep": [r5(p) for p in curve(START, START + STEP)],
    "line": [START + STEP * k for k in range(3)],
    "labels": {"rad": f"{STEP} rad", "turns": f"{turns} turns", "over": f"+ {over:.1f}°", "arms": str(STEP), "left": str(len(left)), "of": f"of {STEP}"},
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f: json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
