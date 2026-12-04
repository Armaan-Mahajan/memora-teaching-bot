"""euler-identity-walk: start at 1 and take n equal steps, each multiplying by (1 + iπ/n). As n grows the walk
bends into a half circle ending at −1 (that is e^{iπ}). Every position, label and claim is computed here.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
"""
import cmath, json, math, os, sys

NS = [4, 10, 100, 1000]
STEP = lambda n: 1 + 1j * math.pi / n
def walk(n):
    z, pts = 1 + 0j, [1 + 0j]
    for _ in range(n): z *= STEP(n); pts.append(z)
    return pts
W = {n: walk(n) for n in NS}
END = {n: W[n][-1] for n in NS}

def num(v, d=3):
    s = f"{abs(v):.{d}f}"; return ("−" if v < 0 and float(s) != 0 else "") + s
def fmt(z): return f"{num(z.real)} + {num(z.imag)}i" if z.imag >= 0 else f"{num(z.real)} − {num(abs(z.imag))}i"

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
# the end of the walk is (1 + iπ/n)^n, by repeated steps and by the power
for n in NS:
    claim(f"{n} steps of ×(1 + iπ/n) end at (1 + iπ/n)^{n} = {fmt(END[n])}", abs(END[n] - STEP(n) ** n) < 1e-9)
dist = {n: abs(END[n] + 1) for n in NS}
claim(f"four steps end far from −1: |end| = {abs(END[4]):.2f}, {dist[4]:.2f} from −1 (line 'four')", abs(END[4]) > 2 and dist[4] > 1.5)
claim(f"ten steps end closer to −1: {dist[10]:.2f} < {dist[4]:.2f} (line 'ten')", dist[10] < dist[4])
claim(f"a hundred and a thousand steps get closer still: {dist[100]:.3f}, {dist[1000]:.4f} (line 'hun')", dist[1000] < dist[100] < dist[10])
claim(f"a thousand steps end on −1 to within 0.006: {dist[1000]:.4f} (line 'land')", dist[1000] < 0.006)
big = 10 ** 6
claim(f"in the limit it is e^(iπ) = −1: n = 10^6 ends {abs(STEP(big) ** big + 1):.1e} from −1, and exp(iπ) = −1", abs(STEP(big) ** big + 1) < 1e-5 and abs(cmath.exp(1j * math.pi) + 1) < 1e-12)
# line 'land': it bends into a half circle (upper half: angles from 0 to π, radius ≈ 1)
claim("the thousand-step walk stays in the upper half plane and its points are within 0.5% of the unit circle (line 'land')",
      all(p.imag >= 0 for p in W[1000]) and all(abs(abs(p) - 1) < 0.005 for p in W[1000]))
# line 'turn': every step turns by the same angle, atan(π/n); n of them add up to π
turn = {n: n * math.atan(math.pi / n) for n in NS}
claim(f"every step turns by the same angle", all(abs((b / a).real * 0 + cmath.phase(b / a) - math.atan(math.pi / n)) < 1e-9 for n in NS for a, b in zip(W[n], W[n][1:])))
claim(f"the total turn is {turn[1000]:.5f} rad, which is π = {math.pi:.5f} (within 2e-5) for a thousand steps (line 'turn')", abs(turn[1000] - math.pi) < 2e-5 and turn[4] < turn[10] < turn[100] < turn[1000] < math.pi)
# line 'stretch': each step is a bit longer than 1 in length; the walk ends |z| = (1+π²/n²)^(n/2)
off = {n: abs(END[n]) - 1 for n in NS}
claim(f"a thousand steps end {100 * off[1000]:.2f}% off the circle: about half a percent (0.45 to 0.55) (line 'stretch')", 0.0045 < off[1000] < 0.0055)
claim("the stretch shrinks as n grows", off[4] > off[10] > off[100] > off[1000] > 0)
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims):
    print("claims failed; data.json not written"); sys.exit(1)

def pts(n, every=1): return [[round(p.real, 5), round(p.imag, 5)] for p in W[n][::every]]
data = {
    "ns": NS,
    "walks": {str(n): pts(n, 10 if n == 1000 else 1) for n in NS},
    "labels": {"one": "1", "minusOne": "−1", "pi": "π", "formula": "n",
               "end": {str(n): fmt(END[n]) for n in NS},
               "off": f"{100 * off[1000]:.2f}%"},
    "pos": {"one": [1, 0], "minusOne": [-1, 0], "top": [0, 1]},
    "circle": [[round(math.cos(a * math.pi / 120), 5), round(math.sin(a * math.pi / 120), 5)] for a in range(121)],
    "claims": [c["claim"] for c in claims],
}
json.dump(data, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
