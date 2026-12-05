"""compound-interest-e: $1 at 100% a year, interest paid n times a year: (1 + 1/n)^n, exact, and the ceiling e.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Independent check: e = sum of 1/k! (a different method from the limit); every bar is below it because the binomial
expansion of (1 + 1/n)^n has terms C(n,k)/n^k <= 1/k!.
"""
import json, os, sys
from decimal import Decimal, getcontext
from fractions import Fraction
from math import factorial
getcontext().prec = 60

NS = [1, 2, 12, 365, 1_000_000, 10_000_000]
NLAB = ["1", "2", "12", "365", "1M", "10M"]
val = lambda n: (Decimal(1) + Decimal(1) / Decimal(n)) ** n
V = [val(n) for n in NS]
E = sum(Decimal(1) / factorial(k) for k in range(0, 40))
dollars = lambda v, dp: f"${v:.{dp}f}"

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim("once a year: (1 + 1/1)^1 = 2 exactly (line 'once')", Fraction(2, 1) ** 1 == 2)
claim("twice a year: (3/2)^2 = 9/4 = 2.25 exactly (line 'half')", Fraction(3, 2) ** 2 == Fraction(9, 4) and V[1] == Decimal("2.25"))
claim(f"every month: {V[2]:.5f} rounds to $2.61 (line 'month')", dollars(V[2], 2) == "$2.61")
claim(f"every day: {V[3]:.5f} rounds to $2.71 (line 'day')", dollars(V[3], 2) == "$2.71")
claim(f"a million times: {V[4]:.6f} rounds to 2.718 (line 'million')", f"{V[4]:.3f}" == "2.718")
claim(f"ten million times: {V[5]:.7f} rounds to 2.718 (line 'ten')", f"{V[5]:.3f}" == "2.718")
claim("more payments never lowers the amount: the values rise with n", all(a < b for a, b in zip(V, V[1:])))
claim(f"every bar is below e = {E:.10f} (the ceiling; line 'wall')", all(v < E for v in V))
claim(f"the climb slows: day to a million adds {V[4]-V[3]:.4f}, once to twice adds {V[1]-V[0]:.2f} (line 'slow')",
      (V[4] - V[3]) < Decimal("0.01") < (V[1] - V[0]))
claim(f"the last bar is within 0.0000005 of e: {E - V[5]:.8f} (line 'level')", E - V[5] < Decimal("0.0000005"))
claim(f"e to five places is 2.71828 (line 'level')", f"{E:.5f}" == "2.71828")

for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims):
    print("claims failed; data.json not written"); sys.exit(1)
data = {
    "start": {"value": 1.0, "label": "$1"},
    "bars": [{"n": n, "nLabel": NLAB[i], "value": float(V[i]), "label": dollars(V[i], 2 if i < 4 else 3)} for i, n in enumerate(NS)],
    "e": {"value": float(E), "label": "2.71828…"},
    "premise": "$1 · 100% interest a year",
    "claims": [c["claim"] for c in claims],
}
json.dump(data, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w"), ensure_ascii=False, indent=1)
print(f"all {len(claims)} claims hold; wrote data.json")
