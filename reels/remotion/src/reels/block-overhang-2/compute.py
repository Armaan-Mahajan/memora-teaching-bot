"""block-overhang-2: the harmonic stack. Every block position, balance point and number the reel shows is computed here,
checked, and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Units: x in block lengths, measured from the table edge (x = 0, positive = out past the edge); y in block layers (the
bottom block sits on layer 0). Blocks are uniform and identical, so a block's balance point is its middle, and the
balance point of several blocks is the average of their middles. Block k counts from the top (k = 1 is the top block).
The harmonic stack: block k sticks out 1/(2k) past the block (or table) under it, so its right end is
r_k = sum_{j=k..n} 1/(2j) and the whole stack leans out r_1 = H_n / 2.
Statics: the blocks above any edge balance exactly on it (the limiting, just-balanced stack; the line says "just balances").
History and the corbelled roof are sourced in script.json "sources"; everything else is here.
"""
import json, math, os, sys
from fractions import Fraction as F

STACKS = [4, 8, 16, 32, 31, 227]


def stack(n):
    """exact right ends r_1..r_n (top to bottom) of the n-block harmonic stack"""
    r = [sum(F(1, 2 * j) for j in range(k, n + 1)) for k in range(1, n + 1)]
    return r


def H(n): return sum(F(1, k) for k in range(1, n + 1))


def outline(r):
    """the union of the blocks as one polygon (x, layer), anticlockwise: right side steps up and out, left side back down.
    Block k (top = 1) occupies x in [r_k - 1, r_k], layers [n - k, n - k + 1]."""
    n = len(r); pts = []
    for i in range(n):                      # right side, bottom block first
        k = n - i; x = float(r[k - 1])
        pts += [[x, i], [x, i + 1]]
    for i in range(n - 1, -1, -1):          # left side, top block first
        k = n - i; x = float(r[k - 1]) - 1
        pts += [[x, i + 1], [x, i]]
    return pts


def com(r, k):
    """balance point (x) of the top k blocks"""
    return sum(ri - F(1, 2) for ri in r[:k]) / k


stacks = {n: stack(n) for n in STACKS}
r4 = stacks[4]
steps4 = [r4[k] - (r4[k + 1] if k + 1 < 4 else 0) for k in range(4)]   # how far block k sticks out past the one under it

# the corbelled roof (line 'corbel'): two 4-block stacks, mirrored, on two walls; the gap between the walls is twice the
# lean, so the two top blocks just meet in the middle
gap = 2 * r4[0]

data = {
    "stacks": {str(n): {"right": [round(float(x), 6) for x in stacks[n]], "lean": round(float(stacks[n][0]), 6),
                        "outline": [[round(x, 6), y] for x, y in outline(stacks[n])]} for n in STACKS},
    "com4": [round(float(com(r4, k)), 6) for k in range(1, 5)],        # balance point of the top k blocks, k = 1..4
    "edges4": [round(float(r4[k]) if k < 4 else 0.0, 6) for k in range(1, 5)],   # the edge under the top k blocks
    "steps4": [round(float(x), 6) for x in steps4],
    "gap": round(float(gap), 6),
    "labels": {
        "steps": ["½", "¼", "⅙", "⅛"],
        "sum4": "25/24", "sum4dec": f"{float(r4[0]):.2f}",
        "lean": {str(n): f"{float(stacks[n][0]):.2f}" for n in STACKS},
        "gain": {"8": f"+{float(stacks[8][0] - stacks[4][0]):.2f}", "16": f"+{float(stacks[16][0] - stacks[8][0]):.2f}",
                 "32": f"+{float(stacks[32][0] - stacks[16][0]):.2f}"},
        "count": {str(n): str(n) for n in STACKS},
        "two": "2", "three": "3",
        "johnson": "Paul B. Johnson", "year": "1955", "lire": "the Leaning Tower of Lire",
        "atreus": "Treasury of Atreus", "atreusH": "about 13 m high", "corbel": "a corbelled roof, each layer stepped in",
    },
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

for n in STACKS:
    r = stacks[n]
    # the blocks above every edge balance on it: the top k blocks' balance point is exactly over the edge under them
    claim(f"{n} blocks: the blocks above every edge balance exactly on it (line 'balance')",
          all(com(r, k) == (r[k] if k < n else 0) for k in range(1, n + 1)))
    claim(f"{n} blocks: the stack leans out H_n / 2", r[0] == H(n) / 2)
    claim(f"{n} blocks: each block sticks out 1/(2k) past the one under it",
          all(r[k - 1] - (r[k] if k < n else 0) == F(1, 2 * k) for k in range(1, n + 1)))
    claim(f"{n} blocks: the outline is the union of the blocks (2 corners per layer per side)", len(outline(r)) == 4 * n)
claim("four blocks: the steps are a half, a quarter, a sixth, an eighth (line 'example')", steps4 == [F(1, 2), F(1, 4), F(1, 6), F(1, 8)])
claim("four blocks lean out 25/24 of a block (line 'sum')", r4[0] == F(25, 24))
claim("the top block is completely past the edge: its left end is past the table (line 'past')", r4[0] - 1 > 0)
claim("doubling 4 → 8 adds at least a quarter (line 'double')", stacks[8][0] - stacks[4][0] >= F(1, 4))
claim("every doubling n → 2n adds at least a quarter, n = 1 .. 2^12 (line 'again')",
      all(H(2 * n) / 2 - H(n) / 2 >= F(1, 4) for n in [2 ** e for e in range(0, 13)]))
claim("... because each of the n new steps 1/(2k), k = n+1 .. 2n, is at least 1/(4n) (the doubling argument)",
      all(all(F(1, 2 * k) >= F(1, 4 * n) for k in range(n + 1, 2 * n + 1)) for n in (1, 2, 4, 8, 16, 32)))
claim("two blocks out takes 31 blocks: H_31/2 ≥ 2 > H_30/2 (line 'slow')", H(31) / 2 >= 2 > H(30) / 2)
claim("three blocks out takes 227 blocks: H_227/2 ≥ 3 > H_226/2 (line 'three')", H(227) / 2 >= 3 > H(226) / 2)
claim("the drawn lean labels are rounded from H_n / 2", all(data["labels"]["lean"][str(n)] == f"{float(H(n) / 2):.2f}" for n in STACKS))
claim("the corbelled roof: two mirrored four-block stacks meet exactly in the middle", gap - 2 * r4[0] == 0)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
