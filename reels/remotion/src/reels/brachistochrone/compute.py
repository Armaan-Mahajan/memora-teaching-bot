"""brachistochrone: three frictionless ramps from A to B, and the cycloid's two famous properties, simulated and checked.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Physics: a bead on a frictionless track, released from rest, moves along arc length s with s'' = −g·dy/ds. Each track is
a dense polyline (20 001 points); the motion is integrated with RK4 (dt = 20 µs). Every time the script states is checked
two ways: the simulation against the closed form (cycloid π√(r/g), straight line L·√(2/(gH))) or against an independent
quadrature T = ∫ ds / √(2g·depth) (the dive). The scene draws the simulated positions; it never animates its own physics.
Sizes: r = 0.5 m, so A→B is π·r = 1.571 m across and 2r = 1 m down (a tabletop demo).
"""
import json, math, os, sys
import numpy as np

g, r = 9.81, 0.5
W, H = math.pi * r, 2 * r                  # B = (W, −H): the cycloid's lowest point
K_DIVE = 20                                # dive: y = −H·(1 − (1 − x/W)^K): almost straight down, then flat
N, DT, HZ = 20001, 2e-5, 240               # polyline points, RK4 step (s), export rate (samples per sim second)

def cycloid(th): return r * (th - np.sin(th)), -r * (1 - np.cos(th))
def make(kind):
    if kind == "straight": u = np.linspace(0, 1, N); return W * u, -H * u
    if kind == "cycloid": return cycloid(np.linspace(0, math.pi, N))
    u = np.linspace(0, 1, N) ** 2          # dive: denser near the steep start
    return W * u, -H * (1 - (1 - u) ** K_DIVE)

def run(x, y, s0=0.0):
    """RK4 along the track from rest at arc length s0. Returns (finish time, samples [t, x, y, v] at HZ, final v)."""
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))]); dyds = np.gradient(y, s)
    acc = lambda q: -g * np.interp(q, s, dyds)
    q, v, t, nxt, out = s0, 0.0, 0.0, 0.0, []
    while True:
        if t >= nxt - 1e-12: out.append([t, float(np.interp(q, s, x)), float(np.interp(q, s, y)), v]); nxt += 1 / HZ
        k1q, k1v = v, acc(q); k2q, k2v = v + DT / 2 * k1v, acc(q + DT / 2 * k1q)
        k3q, k3v = v + DT / 2 * k2v, acc(q + DT / 2 * k2q); k4q, k4v = v + DT * k3v, acc(q + DT * k3q)
        qn, vn = q + DT / 6 * (k1q + 2 * k2q + 2 * k3q + k4q), v + DT / 6 * (k1v + 2 * k2v + 2 * k3v + k4v)
        if qn >= s[-1]:
            f = (s[-1] - q) / (qn - q); T = t + DT * f; vT = v + (vn - v) * f
            out.append([T, float(x[-1]), float(y[-1]), vT]); return T, np.array(out), vT, s[-1]
        q, v, t = qn, vn, t + DT

def quad_dive(n=400001):
    """Independent check of the dive time: T = ∫ |dr/du| / √(2g·depth) du with u = w² (removes the 1/√u at the start)."""
    w = np.linspace(0, 1, n); u = w * w
    depth = H * (1 - (1 - u) ** K_DIVE); speed = np.hypot(W, H * K_DIVE * (1 - u) ** (K_DIVE - 1))
    f = np.empty_like(w); f[1:] = speed[1:] * 2 * w[1:] / np.sqrt(2 * g * depth[1:])
    f[0] = math.hypot(W, H * K_DIVE) * 2 / math.sqrt(2 * g * H * K_DIVE)   # limit w→0: depth ≈ H·K·w²
    return float(np.sum((f[1:] + f[:-1]) / 2 * np.diff(w)))

race = {k: run(*make(k)) for k in ("straight", "dive", "cycloid")}
T = {k: v[0] for k, v in race.items()}; L = {k: v[3] for k, v in race.items()}; VEND = {k: v[2] for k, v in race.items()}
T_CYC = math.pi * math.sqrt(r / g); T_STR = math.hypot(W, H) * math.sqrt(2 / (g * H)); T_DIVE_Q = quad_dive()
VMAX = math.sqrt(2 * g * H)

# the tautochrone: release from rest at three points on the cycloid (θ0 = 0 is A itself)
THETA0 = [0.0, 1.6, 2.4]
cx, cy = make("cycloid"); cs = np.concatenate([[0], np.cumsum(np.hypot(np.diff(cx), np.diff(cy)))])
taut = []
for th0 in THETA0:
    s0 = 4 * r * (1 - math.cos(th0 / 2))   # arc length along the cycloid from A to θ0
    taut.append(run(cx, cy, s0))

# when the dive reaches 99% of top speed, and where everyone is at that moment
def first_time(samples, cond):
    for row in samples:
        if cond(row): return row[0]
    return math.inf
t_top = {k: first_time(race[k][1], lambda r_: r_[3] >= 0.99 * VMAX) for k in race}
def x_at(k, t): S = race[k][1]; return float(np.interp(t, S[:, 0], S[:, 1]))

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
rel = lambda a, b: abs(a - b) / b
claim(f"simulated cycloid time {T['cycloid']:.4f} s = π√(r/g) = {T_CYC:.4f} s (within 0.1%)", rel(T["cycloid"], T_CYC) < 1e-3)
claim(f"simulated straight time {T['straight']:.4f} s = L√(2/(gH)) = {T_STR:.4f} s (within 0.1%)", rel(T["straight"], T_STR) < 1e-3)
claim(f"simulated dive time {T['dive']:.4f} s = quadrature {T_DIVE_Q:.4f} s (within 0.1%)", rel(T["dive"], T_DIVE_Q) < 1e-3)
claim("all three start at A and finish at B", all(abs(v[1][0, 1]) < 1e-9 and abs(v[1][0, 2]) < 1e-9 and abs(v[1][-1, 1] - W) < 1e-6 and abs(v[1][-1, 2] + H) < 1e-6 for v in race.values()))
claim(f"the straight ramp is the shortest path: {L['straight']:.3f} m < cycloid {L['cycloid']:.3f} m < dive {L['dive']:.3f} m (line 'straight')",
      L["straight"] < L["cycloid"] < L["dive"])
claim(f"the cycloid wins and the straight ramp comes last: {T['cycloid']:.3f} < {T['dive']:.3f} < {T['straight']:.3f} s (line 'result')",
      T["cycloid"] < T["dive"] < T["straight"])
claim(f"the winning margin is visible: ≥ 5% between each finisher", T["dive"] / T["cycloid"] > 1.05 and T["straight"] / T["dive"] > 1.05)
claim(f"the dive hits top speed first: 99% of √(2gH) at {t_top['dive']:.3f} s vs cycloid {t_top['cycloid']:.3f} s, straight {t_top['straight']:.3f} s (line 'watch')",
      t_top["dive"] < t_top["cycloid"] and t_top["dive"] < t_top["straight"])
claim(f"…but it's behind going forward then: x = {x_at('dive', t_top['dive']):.2f} m vs cycloid {x_at('cycloid', t_top['dive']):.2f} m (line 'watch')",
      x_at("dive", t_top["dive"]) < x_at("cycloid", t_top["dive"]))
claim(f"same speed at the finish: {', '.join(f'{v:.3f}' for v in VEND.values())} m/s = √(2gH) = {VMAX:.3f} (within 0.5%) (line 'speed')",
      all(rel(v, VMAX) < 5e-3 for v in VEND.values()))
claim("energy is conserved along every track: v² = 2g·depth at every sample (within 0.5% of 2gH)",
      all(np.max(np.abs(v[1][:, 3] ** 2 - 2 * g * (-v[1][:, 2]))) < 5e-3 * 2 * g * H for v in race.values()))
for th0, (Tt, S, vT, _) in zip(THETA0, taut):
    claim(f"released at θ = {th0:.1f} (height {-S[0, 2]:.2f} m down), reaches the bottom in {Tt:.4f} s = π√(r/g) (within 0.5%) (line 'taut')",
          rel(Tt, T_CYC) < 5e-3)
# history shown on screen (line 'name'): not computable, so the planner's fact-check subagent verifies it against sources
# (FORMAT.md accuracy contract 4). Johann Bernoulli posed the problem in Acta Eruditorum, June 1696; the name is from the
# Greek brachistos (shortest) + chronos (time).
FACTS = {"who": "Johann Bernoulli", "year": 1696, "word": "brachistochrone", "split": [["brachisto", "shortest"], ["chrone", "time"]]}
claim("the on-screen word splits into its Greek parts", "".join(a for a, _ in FACTS["split"]) == FACTS["word"])
claim("the three tautochrone releases start at different heights", len({round(S[0, 2], 2) for _, S, _, _ in taut}) == 3)

for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims):
    print("claims failed; data.json not written"); sys.exit(1)

def poly(x, y, n=240):
    """the drawn track: points evenly spaced in the curve's own parameter (dense where it bends)"""
    i = np.unique(np.round(np.linspace(0, len(x) - 1, n)).astype(int)); return [[round(float(x[j]), 4), round(float(y[j]), 4)] for j in i]
def thin(S): return [[round(float(a), 4), round(float(b), 4), round(float(c), 3)] for _, a, b, c in S]
fmt_s = lambda t: f"{t:.2f} s"
data = {
    "W": W, "H": H, "r": r, "hz": HZ, "vmax": VMAX,
    "tracks": {k: poly(*make(k)) for k in race},
    "race": {k: {"t": T[k], "samples": thin(race[k][1]), "label": fmt_s(T[k]), "length": round(L[k], 3)} for k in race},
    "order": sorted(race, key=lambda k: T[k]),
    "taut": [{"theta0": th0, "t": Tt, "samples": thin(S)} for th0, (Tt, S, _, _) in zip(THETA0, taut)],
    "tautLabel": fmt_s(T_CYC),
    "facts": FACTS,
    "claims": [c["claim"] for c in claims],
}
json.dump(data, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
