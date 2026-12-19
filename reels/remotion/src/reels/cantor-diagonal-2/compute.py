"""cantor-diagonal-2: every digit, position and label the reel shows is computed here, checked, and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Plane units: one cell of the list is 1 × 1. Rows are numbered from the top; slot 0 is y = 3, slot 6 is y = -3, and the
"new" slot (the diagonal decimal) sits under the list at y = NEW_Y. Digit columns j = 0..6 sit at x = -2.5 + j.
History (Cantor 1891) and the real-world line (Turing 1936, halting problem) are sourced in script.json "sources".
"""
import json, math, os, random, sys
from decimal import Decimal, getcontext

getcontext().prec = 60
N = 7                                         # rows shown, and digits shown per row
NEW_Y = -4.3

# the list: seven familiar decimals between 0 and 1, in an order picked so the diagonal walks through both cases of the rule
names = ["pi minus three", "a quarter", "a third", "root two over two", "a half", "golden ratio minus one", "root two minus one"]
two = Decimal(2).sqrt(); five = Decimal(5).sqrt()
pi = Decimal("3.14159265358979323846264338327950288419716939937510")
values = [pi - 3, Decimal(1) / 4, Decimal(1) / 3, two / 2, Decimal(1) / 2, (five - 1) / 2, two - 1]


def digits(x, n=N):
    """the first n digits after the point (truncated, as written out)"""
    assert 0 < x < 1
    s = format(x, "f").split(".")[1] + "0" * n
    return [int(c) for c in s[:n]]


def change(d):
    """the rule as spoken: not a five → five; a five → four (only 4s and 5s, so no 0.4999… = 0.5000… double names)"""
    return 4 if d == 5 else 5


def diagonal(rows):
    return [change(rows[i][i]) for i in range(len(rows))]


rows = [digits(v) for v in values]
new = diagonal(rows)
# the twist: the new decimal is added as row one; the others move down a row (row seven falls off the screen)
rows2 = [new] + rows[: N - 1]
new2 = diagonal(rows2)

cell = lambda slot, j: [-2.5 + j, 3 - slot if slot != "new" else NEW_Y]
fmt = lambda ds: "0." + "".join(map(str, ds)) + "…"

data = {
    "N": N, "newY": NEW_Y,
    "rows": rows, "new": new, "rows2": rows2, "new2": new2,
    "colX": [-2.5 + j for j in range(N)], "slotY": [3 - k for k in range(N)],
    "labelX": -4.6, "pointX": -3.55, "moreX": 4.35,
    "labels": {
        "rows": [str(i + 1) for i in range(N)], "newRow": "new", "programs": [f"P{i + 1}" for i in range(N)],
        "new": fmt(new), "new2": fmt(new2), "ne": "≠",
        "rule": ["not 5 → 5", "5 → 4"],
        "cantor": "Georg Cantor", "cantorYear": "1891", "turing": "Alan Turing", "turingYear": "1936", "stops": "stops?",
    },
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

claim("every listed decimal is between zero and one (line 'hook')", all(0 < v < 1 for v in values))
claim("the shown digits are the true first seven digits of each listed decimal", all(
    rows[i] == [int(c) for c in format(values[i], ".30f").split(".")[1][:N]] for i in range(N)))
claim("row one starts with a one, so it becomes a five (line 'example')", rows[0][0] == 1 and new[0] == 5)
claim("row two's second digit is a five, so it becomes a four (line 'example')", rows[1][1] == 5 and new[1] == 4)
claim("the rule: not a five makes a five, a five makes a four (line 'rule')",
      all(new[i] == (4 if rows[i][i] == 5 else 5) for i in range(N)) and change(5) == 4 and all(change(d) == 5 for d in range(10) if d != 5))
claim("the new decimal is not row one: its first digit differs (line 'check')", new[0] != rows[0][0])
claim("every row differs from the new decimal in its own digit (line 'check2')", all(new[i] != rows[i][i] for i in range(N)))
claim("the new decimal has only 4s and 5s, so it has one decimal name only (no 0.4999… = 0.5)", set(new) <= {4, 5} and set(new2) <= {4, 5})
claim("so it is on no row of the list (line 'missed')", all(new != r for r in rows))
claim("added as row one, the new diagonal builds another decimal that's missing (line 'again')",
      rows2[0] == new and all(new2[i] != rows2[i][i] for i in range(N)) and all(new2 != r for r in rows2) and new2 != new)
# line 'any': the construction escapes any list. Checked on 2,000 seeded random lists of 40 rows × 40 digits, including
# lists that already hold 4/5-only decimals and lists built to contain earlier diagonals
rng = random.Random(1891); ok = True
for trial in range(2000):
    L = [[rng.randrange(10) for _ in range(40)] for _ in range(40)]
    if trial % 3 == 0: L[rng.randrange(40)] = [rng.choice((4, 5)) for _ in range(40)]
    d = diagonal(L)
    if trial % 5 == 0: L2 = [d] + L[:-1]; d2 = diagonal(L2); ok &= all(d2 != r for r in L2)
    ok &= all(d[i] != L[i][i] for i in range(40)) and all(d != r for r in L)
claim("any list: the diagonal decimal differs from every row (2,000 random lists) (line 'any')", ok)
claim("the list is numbered one, two, three… down the rows (line 'number')", data["labels"]["rows"] == [str(i) for i in range(1, N + 1)])
claim("the cells fit the stage: x within ±5, y within 3.5 … NEW_Y − 0.5",
      all(abs(x) <= 5 for x in data["colX"] + [data["labelX"], data["moreX"]]) and NEW_Y - 0.5 > -5)
claim("the decimal labels are the digits shown", data["labels"]["new"] == "0." + "".join(map(str, new)) + "…")

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
print("list:", [fmt(r) for r in rows], "new:", fmt(new), "new2:", fmt(new2))
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
