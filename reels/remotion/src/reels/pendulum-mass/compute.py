"""pendulum-mass: two pendulums, the same 1 m string, 1 kg and 10 kg bobs, released from 15 degrees.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Physics: a point-mass bob on a light rigid string. Torque about the pivot: m·g·L·sin(θ) = I·θ'' with I = m·L², so the
mass appears on both sides. The sim keeps m in both (it does not cancel it by hand) and integrates with RK4 (dt = 0.2 ms).
Checks: the period against the exact pendulum period T = 2π√(L/g) / AGM(1, cos(θ0/2)) (an independent method),
energy conservation, and that the 1 kg and 10 kg swings agree.
"""
import json, math, os, sys
g, L, TH0 = 9.81, 1.0, math.radians(15)
MASSES = [1.0, 10.0]
DT, HZ, TEND = 2e-4, 60, 60.0

def run(m):
    I = m * L * L
    acc = lambda th: -m * g * L * math.sin(th) / I
    th, w, t, nxt, out = TH0, 0.0, 0.0, 0.0, []
    zero_cross = []                               # times θ crosses 0 going down (one per period)
    n = int(round(TEND / DT))
    for k in range(n + 1):
        if t >= nxt - 1e-12: out.append([round(th, 6), round(L * w, 5)]); nxt += 1 / HZ
        k1t, k1w = w, acc(th); k2t, k2w = w + DT / 2 * k1w, acc(th + DT / 2 * k1t)
        k3t, k3w = w + DT / 2 * k2w, acc(th + DT / 2 * k2t); k4t, k4w = w + DT * k3w, acc(th + DT * k3t)
        thn, wn = th + DT / 6 * (k1t + 2 * k2t + 2 * k3t + k4t), w + DT / 6 * (k1w + 2 * k2w + 2 * k3w + k4w)
        if th > 0 >= thn: zero_cross.append(t + DT * th / (th - thn))
        th, w, t = thn, wn, t + DT
    return out, zero_cross, th, w

def agm(a, b):
    while abs(a - b) > 1e-15: a, b = (a + b) / 2, math.sqrt(a * b)
    return a

res = [run(m) for m in MASSES]
T_EXACT = 2 * math.pi * math.sqrt(L / g) / agm(1, math.cos(TH0 / 2))
T_SMALL = 2 * math.pi * math.sqrt(L / g)
T_SIM = [(zc[1] - zc[0]) for _, zc, _, _ in res]
maxdiff = max(abs(a[0] - b[0]) for a, b in zip(res[0][0], res[1][0]))
claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim(f"simulated period {T_SIM[0]:.4f} s (1 kg) and {T_SIM[1]:.4f} s (10 kg) match the exact T = {T_EXACT:.4f} s (within 0.05%) (line 'time')",
      all(abs(T - T_EXACT) / T_EXACT < 5e-4 for T in T_SIM))
claim(f"one swing takes about two seconds: {T_SIM[0]:.2f} s (line 'time')", 1.95 < T_SIM[0] < 2.05)
claim(f"the 1 kg and 10 kg bobs agree at every sample: largest angle difference {maxdiff:.2e} rad (lines 'tog', 'again', 'speeds')", maxdiff < 1e-9)
claim("the speeds are the same on both sides at every sample (line 'speeds')", max(abs(a[1] - b[1]) for a, b in zip(res[0][0], res[1][0])) < 1e-8)
claim(f"the small-angle formula 2π√(L/g) = {T_SMALL:.4f} s is within 0.5% of the exact period at 15° (it has no m in it)", abs(T_SMALL - T_EXACT) / T_EXACT < 5e-3)
for (S, _, thf, wf), m in zip(res, MASSES):
    E0 = m * g * L * (1 - math.cos(TH0)); Ef = m * g * L * (1 - math.cos(thf)) + 0.5 * m * (L * wf) ** 2
    claim(f"energy conserved for {m:g} kg over {TEND:.0f} s: drift {abs(Ef - E0) / E0:.1e} (within 1e-6)", abs(Ef - E0) / E0 < 1e-6)
W = [m * g for m in MASSES]
claim(f"the heavy bob's weight is ten times the light one's: {W[1]:.1f} N vs {W[0]:.2f} N (line 'pull')", abs(W[1] / W[0] - 10) < 1e-12)
claim("the heavy bob's mass is ten times the light one's (line 'move')", MASSES[1] / MASSES[0] == 10)
claim("pull per kilogram is the same for both: m·g/m = g (line 'cancel')", all(abs(w / m - g) < 1e-12 for w, m in zip(W, MASSES)))
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims):
    print("claims failed; data.json not written"); sys.exit(1)
data = {
    "L": L, "g": g, "th0": TH0, "hz": HZ, "T": T_SIM[0],
    "masses": MASSES, "massLabels": [f"{m:g} kg" for m in MASSES], "weightLabels": [f"{w:.3g} N" for w in W], "weights": W,
    "samples": [S for S, _, _, _ in res],          # rows [theta, speed m/s]
    "periodLabel": f"{T_SIM[0]:.2f} s", "lengthLabel": f"{L:g} m", "gLabel": f"g = {g} m/s²",
    "claims": [c["claim"] for c in claims],
}
json.dump(data, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
