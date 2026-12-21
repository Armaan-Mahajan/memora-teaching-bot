"""light-wave-fields-2: a snapshot of a plane light wave, its two fields and the numbers the reel says, checked and
written to data.json for Reel.tsx.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

World units, y up (kit/cam3d.ts). The wave travels along +x. The electric field E points along y, the magnetic field B
along z: E = E0 sin(kx − ωt) ŷ, B = B0 sin(kx − ωt) ẑ with B0 = E0 / c. The picture is a frozen snapshot (t = 0): no
motion is played, so no speed factor applies. B is drawn as c·B, the same height as E (labelled "B × c" on screen);
the readouts give the real values.
Each field is a ribbon (a Surface between the axis and the curve) plus a tube along its curve; the travel direction is
an axis tube with a cone at its head.
"""
import json, math, os, sys

C_LIGHT = 299_792_458.0          # m/s (exact, SI)
E0 = 300.0                       # V/m: the electric field's peak
B0 = E0 / C_LIGHT                # T
X0, X1 = -3.0, 3.0               # world: where the wave is drawn
LAM = 3.0                        # drawn wavelength (world units): two whole waves
AMP = 1.25                       # drawn peak height (world units) for E and for c·B
N = 161                          # samples along x
k = 2 * math.pi / LAM

xs = [X0 + (X1 - X0) * i / (N - 1) for i in range(N)]
Ey = [AMP * math.sin(k * x) for x in xs]
Bz = [AMP * math.sin(k * x) for x in xs]          # c·B, drawn at E's height

r4 = lambda v: [round(a, 4) for a in v]
e_curve = [r4([x, e, 0.0]) for x, e in zip(xs, Ey)]
b_curve = [r4([x, 0.0, b]) for x, b in zip(xs, Bz)]
e_grid = [[r4([x, 0.0, 0.0]), r4([x, e, 0.0])] for x, e in zip(xs, Ey)]
b_grid = [[r4([x, 0.0, 0.0]), r4([x, 0.0, b])] for x, b in zip(xs, Bz)]
AX0, AX1, HEAD = X0 - 0.5, X1 + 0.55, 0.55          # the travel axis, and its cone's length
cone = []                                           # rows: angle around the axis; cols: base ring → tip
for j in range(25):
    a = 2 * math.pi * j / 24
    cone.append([r4([AX1, 0.16 * math.cos(a), 0.16 * math.sin(a)]), r4([AX1 + HEAD, 0.0, 0.0])])
peak = LAM / 4                                      # the first peak right of the origin: sin(k x) = 1
peaks = [x for x in (peak - LAM, peak, peak + LAM) if X0 <= x <= X1]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
dot = lambda a, b: sum(p * q for p, q in zip(a, b))
cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
eh, bh, travel = [0, 1, 0], [0, 0, 1], [1, 0, 0]

claim("E is at right angles to the travel (line 'hook', 'electric': up and down, never along the beam)", dot(eh, travel) == 0
      and all(p[1][0] == q[0] and p[0][0] == q[0] for p, q in zip(e_grid, e_curve)))
claim("B is at right angles to the travel and to E (line 'answer': sideways)", dot(bh, travel) == 0 and dot(bh, eh) == 0)
claim("E × B points along the travel: B swings the side the picture shows", cross(eh, bh) == travel)
claim("the drawn E wiggles only in y, the drawn B only in z (lines 'electric', 'answer')",
      all(p[2] == 0 for p in e_curve) and all(p[1] == 0 for p in b_curve))
claim("their peaks line up: E and B are in phase, zero at the same places (line 'together')",
      all(abs(e - b) < 1e-12 for e, b in zip(Ey, Bz)))

# Maxwell, checked numerically on E = E0 sin(kx − ωt) ŷ, B = B0 sin(kx − ωt) ẑ with real units (λ = 500 nm)
lam_real = 500e-9; kr = 2 * math.pi / lam_real; w = C_LIGHT * kr; h, dt = lam_real * 1e-6, 1e-6 / (C_LIGHT * kr)
E = lambda x, t: E0 * math.sin(kr * x - w * t); B = lambda x, t: B0 * math.sin(kr * x - w * t)
pts = [(lam_real * i / 37, (i / 41) / (C_LIGHT / lam_real)) for i in range(37)]
far = lambda x, t: (B(x, t + dt) - B(x, t - dt)) / (2 * dt) + (E(x + h, t) - E(x - h, t)) / (2 * h)            # ∂Bz/∂t = −∂Ey/∂x
amp = lambda x, t: (E(x, t + dt) - E(x, t - dt)) / (2 * dt) + C_LIGHT ** 2 * (B(x + h, t) - B(x - h, t)) / (2 * h)   # ∂Ey/∂t = −c²∂Bz/∂x
claim("Faraday's law holds for this wave with B0 = E0/c", max(abs(far(x, t)) for x, t in pts) < 1e-6 * E0 * kr)
claim("the Ampère–Maxwell law holds for it too", max(abs(amp(x, t)) for x, t in pts) < 1e-6 * E0 * w)
claim("B0 = E0 / c: three hundred volts a metre, divided by light's speed, is one microtesla to 2 figures (line 'size')",
      abs(B0 - 1.0e-6) < 0.05e-6 and f"{B0 * 1e6:.1f}" == "1.0")
claim("the drawn picture is two whole waves (peaks line up at the same x on both)", abs((X1 - X0) / LAM - 2) < 1e-12 and len(peaks) == 2)
claim("looking down the beam, the two ribbons make a cross: E along y, B along z, both through the axis (line 'endon')",
      all(p[0][1] == 0 and p[0][2] == 0 for p in e_grid + b_grid))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data = {
    "eCurve": e_curve, "bCurve": b_curve, "eGrid": e_grid, "bGrid": b_grid, "cone": cone,
    "axis": [[AX0, 0, 0], [AX1, 0, 0]], "amp": AMP, "peaks": peaks, "x0": X0, "x1": X1,
    "labels": {"E": "E", "B": "B × c", "travel": "travel", "eName": "electric · peak", "bName": "magnetic · peak",
               "eVal": f"{E0:.0f} V/m", "bVal": f"{B0 * 1e6:.1f} μT", "c": "÷ c"},
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
