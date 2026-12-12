"""point-nine-repeating-2: every number, label and bar length the reel shows is computed here with exact fractions,
checked, and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
The bar is the number line from 0 to 1. Every position is stored as its distance from 1 (the gap), so a gap of a
ten-billionth is still exact in floating point when the scene zooms in on it.
The history line (Euler, 1770) is in script.json "sources" for the fact check; everything else is here.
"""
import json, os, sys
from fractions import Fraction as F

NMAX = 10                                        # the most nines drawn


def nines(n): return "0." + "9" * n if n else "0"
def gapstr(n): return "0." + "0" * (n - 1) + "1" if n else "1"
def value(n): return F(int("9" * n), 10 ** n) if n else F(0)


gaps = [1 - value(n) for n in range(NMAX + 1)]
million, billion = F(1, 10 ** 6), F(1, 10 ** 9)
first_under = lambda target: next(n for n in range(1, 40) if gaps[n] < target)

# long division of 1 by 3: the digits after the point
digits, r = [], 1
for _ in range(60): r *= 10; digits.append(r // 3); r %= 3
calc = "0." + "".join(str(d) for d in digits[:7])          # an 8-digit display: the 0 and seven digits

data = {
    "nmax": NMAX,
    "gaps": [float(g) for g in gaps],                       # gap after n nines: 10^-n
    "num": [nines(n) for n in range(NMAX + 1)],
    "gap": [gapstr(n) for n in range(NMAX + 1)],
    "left": [nines(z) for z in range(NMAX + 1)],            # the left end of the bar when zoomed in z times
    "targets": {"million": float(million), "billion": float(billion)},
    "labels": {
        "one": "1", "zero": "0", "ell": "0.999…", "eq": "= 1", "gapZero": "0",
        "million": "0.000001", "billion": "0.000000001",
        "third": "1/3", "thirdDec": "0.333…", "times": "× 3", "nineDec": "0.999…", "q": "?",
        "rows": [[nines(n), gapstr(n)] for n in (1, 2, 3)],
        "calc": calc, "euler": "Leonhard Euler", "year": "1770",
        "lt": "<",
    },
    "seven": first_under(million), "ten": first_under(billion),
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

claim("n nines leave a gap of exactly 10^-n, for n = 1 … 10 (lines 'zoom', 'example')", all(gaps[n] == F(1, 10 ** n) for n in range(NMAX + 1)))
claim("each new nine fills nine tenths of the gap that was left: the zoomed picture repeats (lines 'zoom', 'again')",
      all(gaps[n + 1] == gaps[n] / 10 and value(n + 1) - value(n) == F(9, 10) * gaps[n] for n in range(NMAX)))
claim("one nine leaves a tenth, two a hundredth, three a thousandth (line 'example')", gaps[1:4] == [F(1, 10), F(1, 100), F(1, 1000)])
claim("every gap with finitely many nines is bigger than zero (line 'ask': the gap shrinks but never hits zero by itself)", all(g > 0 for g in gaps))
claim("seven nines are the first to get under a millionth (line 'beat')", data["seven"] == 7 and gaps[6] == million and gaps[7] < million)
claim("ten nines get under a billionth (line 'any')", data["ten"] == 10 and gaps[10] < billion)
claim("for any gap you name, some number of nines beats it (line 'any'): checked for 1/k, k up to 10^12 by powers",
      all(any(F(1, 10 ** n) < F(1, k) for n in range(1, 40)) for k in [2, 3, 7, 10 ** 6 + 1, 10 ** 9, 10 ** 12]))
claim("a gap that is ≥ 0 and smaller than every 10^-n must be zero (line 'only'): no positive fraction is below them all",
      all(F(1, 10 ** (len(str(q.denominator)) + 1)) < q for q in [F(1, 3), F(1, 10 ** 9), F(7, 10 ** 15), F(1, 123456789)]))
claim("the nines sum to 1: 9/10 + 9/100 + … = (9/10)/(1 − 1/10) (the geometric series, Euler's sum; lines 'history', 'payoff')",
      F(9, 10) / (1 - F(1, 10)) == 1)
claim("a third is 0.333… with threes forever (line 'third'): long division gives remainder 1 every step", all(d == 3 for d in digits))
claim("times three, each 0.33…3 (n threes) becomes 0.99…9 (n nines) (line 'times')",
      all(3 * F(int("3" * n), 10 ** n) == value(n) for n in range(1, NMAX + 1)))
claim("and three thirds is one (line 'times')", 3 * F(1, 3) == 1)
claim("an 8-digit calculator shows a third as 0.3333333: the display runs out, the threes don't (line 'calc')",
      calc == "0.3333333" and len(calc.replace(".", "")) == 8 and all(d == 3 for d in digits))
claim("the readout strings match the values", all(F(data["num"][n]) == value(n) and F(data["gap"][n]) == gaps[n] for n in range(NMAX + 1)))
claim("the target labels match the targets", F(data["labels"]["million"]) == million and F(data["labels"]["billion"]) == billion)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
