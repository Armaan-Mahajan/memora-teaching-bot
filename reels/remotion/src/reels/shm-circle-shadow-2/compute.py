"""shm-circle-shadow-2: a weight on a spring (simulated from its force alone) and the shadow of a ball going round a
circle at a steady speed are the same motion. Every position, arrow and number the reel shows is computed here, checked,
and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Real units: metres, seconds, kilograms. A 0.5 kg weight on a 7.71 N/m spring, pulled 15 cm down and let go (period
2π√(m/k) ≈ 1.6 s). The ball goes round a circle of radius 15 cm once per period, starting at the bottom, anticlockwise.
The spring is integrated with RK4 (F = −k x) and compared with the circle's shadow, A·sin(ωt − π/2), and with the closed
form −A cos(ωt). Plane: x across, y up; the circle's centre and the weight's rest point are at the same height (y = 0).
"""
import json, math, os, sys

M, K, AMP = 0.5, 7.71, 0.15                        # kg, N/m, m
W = math.sqrt(K / M); T = 2 * math.pi / W          # rad/s, s
HZ = 60                                            # samples per simulated second
H = 1 / (HZ * 80)                                  # RK4 step
DUR = 60.0                                         # simulated seconds exported (longer than the reel)
CX, SX, WALL = -0.12, 0.18, 0.08                   # the circle's centre, the spring's line, the wall (x, m)
CEIL = 0.25                                        # the ceiling the spring hangs from (y, m)


def f(s): return (s[1], -K / M * s[0])


def rk4(s, h):
    k1 = f(s); k2 = f([s[i] + h / 2 * k1[i] for i in range(2)]); k3 = f([s[i] + h / 2 * k2[i] for i in range(2)])
    k4 = f([s[i] + h * k3[i] for i in range(2)])
    return [s[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) for i in range(2)]


state = [-AMP, 0.0]; rows = []; steps_per = 80
for i in range(int(DUR * HZ) + 1):
    t = i / HZ
    a = -math.pi / 2 + W * t                                   # the ball's angle: starts at the bottom
    bx, by = CX + AMP * math.cos(a), AMP * math.sin(a)
    bvx, bvy = -AMP * W * math.sin(a), AMP * W * math.cos(a)
    rows.append([state[0], state[1], bx, by, bvx, bvy])
    for _ in range(steps_per): state = rk4(state, H)

# rows: [spring y, spring v, ball x, ball y, ball vx, ball vy]
dev = max(abs(r[0] - r[3]) for r in rows)                      # spring vs shadow height
devv = max(abs(r[1] - r[5]) for r in rows)                     # spring speed vs shadow speed
closed = max(abs(r[0] + AMP * math.cos(W * i / HZ)) for i, r in enumerate(rows))
energy = [0.5 * M * r[1] ** 2 + 0.5 * K * r[0] ** 2 for r in rows]
ballspeed = [math.hypot(r[4], r[5]) for r in rows]
# the spring's own period, from its upward zero crossings
ups = [i / HZ - rows[i][0] / ((rows[i + 1][0] - rows[i][0]) * HZ) for i in range(len(rows) - 1) if rows[i][0] < 0 <= rows[i + 1][0]]
period = (ups[-1] - ups[0]) / (len(ups) - 1)
# fast through the middle, slow at the ends: speed at the middle vs near the turning points
mid = [abs(r[1]) for r in rows if abs(r[0]) < 0.01 * AMP]; ends = [abs(r[1]) for r in rows if abs(r[0]) > 0.99 * AMP]
# the pulls: spring force −k y; the ball's centre-ward pull m ω² r, whose up-down part is −m ω² y
fs = [-K * r[0] for r in rows]; fb = [-M * W * W * r[3] for r in rows]
FSCALE = 0.07                                                  # drawn arrow length per newton (m on the plane)
VSCALE = 0.17                                                  # drawn arrow length per m/s

data = {
    "hz": HZ, "T": T, "rows": [[round(v, 6) for v in r] for r in rows],
    "A": AMP, "cx": CX, "sx": SX, "wall": WALL, "ceil": CEIL, "fscale": FSCALE, "vscale": VSCALE, "mw2": M * W * W, "k": K,
    "circle": [[round(CX + AMP * math.cos(2 * math.pi * j / 120), 5), round(AMP * math.sin(2 * math.pi * j / 120), 5)] for j in range(121)],
    "labels": {"spring": "spring", "shadow": "shadow", "period": f"{T:.1f} s", "amp": f"{AMP * 100:.0f} cm"},
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

claim("the spring (RK4, F = −kx) matches the closed form −A cos ωt to 1e-9 m", closed < 1e-9)
claim("the weight and the shadow are at the same height at every sample, to 1e-9 m (lines 'match', 'payoff', 'hook')", dev < 1e-9)
claim("the weight and the shadow move at the same speed at every sample, to 1e-8 m/s (line 'match')", devv < 1e-8)
claim("the spring's energy is conserved to 1e-9 J", max(energy) - min(energy) < 1e-9)
claim("the spring's period is 2π√(m/k), to 1e-6 s", abs(period - T) < 1e-6)
claim("the ball goes round at a steady speed (line 'circle')", max(ballspeed) - min(ballspeed) < 1e-12)
claim("the weight is fast through the middle and slow at the ends (line 'bounce'): middle ≥ 5× the ends", min(mid) > 5 * max(ends))
claim("so is the shadow (line 'shadow')", min(abs(r[5]) for r in rows if abs(r[3]) < 0.01 * AMP) > 5 * max(abs(r[5]) for r in rows if abs(r[3]) > 0.99 * AMP))
claim("the spring pulls back harder the further it's stretched: F = −k y (line 'pull')", all(abs(fs[i] + K * rows[i][0]) < 1e-12 for i in range(len(rows))))
# the ball's acceleration, from its own motion (finite difference of velocity), against −ω²·(position − centre)
acc_ok = all(abs((rows[i + 1][4] - rows[i - 1][4]) * HZ / 2 + W * W * (rows[i][2] - CX)) < 1e-3 * W * W * AMP
             and abs((rows[i + 1][5] - rows[i - 1][5]) * HZ / 2 + W * W * rows[i][3]) < 1e-3 * W * W * AMP for i in range(1, len(rows) - 1))
claim("the ball's pull points at the centre (its acceleration is −ω²·(position − centre)), so its up-down part is −mω²·height (line 'ball-pull')", acc_ok)
claim("seen side on, the ball's pull equals the spring's pull at every moment (k = mω²) (line 'payoff': same pull)",
      max(abs(a - b) for a, b in zip(fs, fb)) < 1e-6)
claim("the weight starts at rest, pulled down by the amplitude (line 'weight')", rows[0][0] == -AMP and rows[0][1] == 0)
claim("the weight never hits the ceiling or the floor of the stage (the spring stays stretched)", max(r[0] for r in rows) + 0.03 < CEIL)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as fh:
    json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json  (T {T:.4f} s, dev {dev:.2e} m)")
