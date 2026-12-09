"""hatbox-sphere-area-2: a ball in a can; every horizontal slice has the same area on the ball as on the can's label.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

World units, y up (kit/cam3d.ts). Ball of radius R centred at the origin; the can is the cylinder of radius R from y = −R
to y = R. Both are meshed in NY + 1 rows evenly spaced in height (row i at y = R − 2R·i/NY), so a slice of rows a..a+K is
the same height band on both. At height y the ball's ring has radius ρ = √(R² − y²); its surface there slopes, so a strip
of height dy runs R/ρ · dy along the surface. Ring factor ρ/R times strip factor R/ρ is 1 at every height: the band's area
is 2πR·dy on both (Archimedes). Checked independently by summing the ball's band area as a surface of revolution.
"""
import json, math, os, sys
from fractions import Fraction

R = 2.0
NY, NA = 80, 72                    # rows in height, columns round
K = 6                              # slice thickness in rows (0.15 R)
MAIN = 13                          # the slice we read numbers off: rows 13..19, centred at y = 0.6 R
UP = 1.012                         # paint sits just outside the surfaces

ys = [R - 2 * R * i / NY for i in range(NY + 1)]
def ring(y, rad): return [[rad * math.sin(2 * math.pi * j / NA), y, rad * math.cos(2 * math.pi * j / NA)] for j in range(NA + 1)]
rho = [math.sqrt(max(0.0, R * R - y * y)) for y in ys]
ball = [ring(y, r) for y, r in zip(ys, rho)]
can = [ring(y, R) for y in ys]
ballP = [ring(y * UP, r * UP) for y, r in zip(ys, rho)]
canP = [ring(y, R * UP) for y in ys]

def band_area_ball(y0, y1, n=4000):
    """area of the ball between heights y0 > y1 as a surface of revolution: ∫ 2π ρ ds over the meridian (Simpson)"""
    a0, a1 = math.asin(max(-1, min(1, y1 / R))), math.asin(max(-1, min(1, y0 / R)))   # latitude
    h = (a1 - a0) / n; f = lambda a: 2 * math.pi * (R * math.cos(a)) * R            # ρ · ds/da
    return h / 3 * (f(a0) + f(a1) + sum((4 if k % 2 else 2) * f(a0 + k * h) for k in range(1, n)))
def band_area_can(y0, y1): return 2 * math.pi * R * (y0 - y1)

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim("the ball fits the can: same width (2R) and same height (2R)", max(rho) == R and ys[0] - ys[-1] == 2 * R)
yc = (ys[MAIN] + ys[MAIN + K]) / 2
fr, fs = Fraction(rho[MAIN + K // 2] / R).limit_denominator(20), Fraction(R / rho[MAIN + K // 2]).limit_denominator(20)
claim(f"the main slice sits at y = {yc / R:.2f} R, where the ball's ring has {fr} of the can's radius", abs(yc - 0.6 * R) < 1e-12 and fr == Fraction(4, 5))
claim(f"there the ball's surface slopes so a strip runs {fs} as far as its height (R/ρ)", fs == Fraction(5, 4) and abs(R / rho[MAIN + K // 2] - 1.25) < 1e-12)
claim("four fifths times five quarters is one", fr * fs == 1)
claim("the ball's slice has the same area as the can's slice (surface integral vs 2πR·h)",
      abs(band_area_ball(ys[MAIN], ys[MAIN + K]) / band_area_can(ys[MAIN], ys[MAIN + K]) - 1) < 1e-9)
worst = max(abs(band_area_ball(ys[a], ys[a + K]) / band_area_can(ys[a], ys[a + K]) - 1) for a in range(NY - K + 1))
claim(f"at every height the two slices have the same area (worst ratio error {worst:.1e})", worst < 1e-8)
total_ball = sum(band_area_ball(ys[i], ys[i + 1]) for i in range(NY))
claim(f"stacked, both come to 4πR²: ball {total_ball:.6f}, label {band_area_can(R, -R):.6f}, 4πR² {4 * math.pi * R * R:.6f}",
      abs(total_ball - 4 * math.pi * R * R) < 1e-6 and abs(band_area_can(R, -R) - 4 * math.pi * R * R) < 1e-12)
claim("the ball's area is NOT smaller than the label's, though the ball leaves gaps inside the can (the guess is wrong)",
      abs(total_ball - band_area_can(R, -R)) < 1e-6)

# readouts for every slice position (the sweep on 'any'): ring factor and strip factor at the slice's middle height
reads = []
for a in range(NY - K + 1):
    r = rho[a + K // 2] / R
    reads.append({"ring": f"ring ×{r:.2f}", "strip": f"slanted strip ×{1 / r:.2f}" if r > 0 else "", "product": f"×{r * (1 / r):.2f}" if r > 0 else ""})

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
r4 = lambda v: [round(x, 4) for x in v]
g = lambda grid: [[r4(p) for p in row] for row in grid]
data = {"R": R, "rows": NY + 1, "K": K, "main": MAIN, "ball": g(ball), "can": g(can), "ballP": g(ballP), "canP": g(canP),
        "rim": [r4(p) for p in can[0]], "rimB": [r4(p) for p in can[-1]],
        "radBall": [[0, round(yc, 4), 0], [0, round(yc, 4), round(rho[MAIN + K // 2], 4)]],
        "radCan": [[0, round(yc, 4), 0], [0, round(yc, 4), R]],
        "reads": reads,
        "labels": {"ring": f"ring ×{fr}", "strip": f"slanted strip ×{fs}", "product": f"{fr} × {fs} = {fr * fs}", "guess": "label bigger?",
                   "area": "4πr² = 4πr²"},
        "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"data.json written ({NY + 1} rows × {NA + 1})")
