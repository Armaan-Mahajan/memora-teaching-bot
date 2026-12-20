"""charge-helix-2: an electron in a uniform magnetic field, simulated (RK4 on the Lorentz force), checked against the closed
form, written to data.json for Reel.tsx.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

SI inside, world units outside: 1 world unit = 1 cm, time in ns. The field B points along +x (world x, left to right on
screen). The electron starts with speed 2000 km/s at 75° to the field. The helix's axis is moved to y = z = 0 and its
middle to x = 0, so the camera can orbit the origin.
"""
import json, math, os, sys

M, Q = 9.1093837015e-31, -1.602176634e-19          # electron mass (kg), charge (C)  (CODATA 2018)
BF = 1.0e-3                                          # field (T), along +x
V0, ANG = 2.0e6, math.radians(75)                    # speed (m/s), angle to the field
TURNS = 3
STEPS_PER_TURN = 4000
SAMPLES_PER_TURN = 48

vpar, vperp = V0 * math.cos(ANG), V0 * math.sin(ANG)
OM = Q * BF / M                                       # signed gyrofrequency (rad/s); negative for an electron
T = 2 * math.pi / abs(OM)                             # one turn (s)
R_CLOSED = M * vperp / (abs(Q) * BF)                  # radius m v⊥ / (|q| B)
PITCH_CLOSED = 2 * math.pi * M * vpar / (abs(Q) * BF) # pitch 2π m v∥ / (|q| B)


def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def dot(a, b): return sum(a[i] * b[i] for i in range(3))
def norm(a): return math.sqrt(dot(a, a))
Bv = [BF, 0.0, 0.0]


def force(v): return [Q * c for c in cross(v, Bv)]


def deriv(st):
    v = st[3:]; a = [c / M for c in force(v)]
    return v + a


def rk4(st, h):
    k1 = deriv(st)
    k2 = deriv([st[i] + h / 2 * k1[i] for i in range(6)])
    k3 = deriv([st[i] + h / 2 * k2[i] for i in range(6)])
    k4 = deriv([st[i] + h * k3[i] for i in range(6)])
    return [st[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) for i in range(6)]


def closed(t):
    """the textbook solution for this start: vy = v⊥ cos Ωt, vz = −v⊥ sin Ωt"""
    return [vpar * t, vperp / OM * math.sin(OM * t), vperp / OM * (math.cos(OM * t) - 1)]


h = T / STEPS_PER_TURN
st = [0.0, 0.0, 0.0, vpar, vperp, 0.0]
traj = [(0.0, st)]
for n in range(1, TURNS * STEPS_PER_TURN + 1):
    st = rk4(st, h); traj.append((n * h, st))

# the axis (guiding centre): y = 0, z = −v⊥/Ω from the closed form; checked below against the simulated path's distance
AXIS = [0.0, -vperp / OM]
X_MID = vpar * TURNS * T / 2
to_world = lambda p: [(p[0] - X_MID) * 100, (p[1] - AXIS[0]) * 100, (p[2] - AXIS[1]) * 100]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

speeds = [norm(s[3:]) for _, s in traj]
forces = [force(s[3:]) for _, s in traj]
claim("the speed never changes: |v| stays 2000 km/s to 1 part in a billion over three turns (hook, line 'speed')",
      max(abs(v / V0 - 1) for v in speeds) < 1e-9)
claim("the speed is two thousand kilometres a second (line 'speed')", abs(V0 - 2.0e6) < 1e-6)
claim("the push never stops: the force has the same size, q v⊥ B, at every step (hook: pushed every instant)",
      all(abs(norm(f) / (abs(Q) * vperp * BF) - 1) < 1e-8 for f in forces))
claim("the push is always at right angles to the motion (line 'push')",
      max(abs(dot(f, s[3:])) / (norm(f) * norm(s[3:])) for f, (_, s) in zip(forces, traj)) < 1e-12)
claim("along the field there's no push: the force's x part is zero (line 'along')", max(abs(f[0]) for f in forces) == 0.0)
claim("so it drifts along the field at a steady 518 km/s (line 'along')", max(abs(s[3] - vpar) for _, s in traj) < 1e-6 * V0)
dist = [math.hypot(s[1] - AXIS[0], s[2] - AXIS[1]) for _, s in traj]
claim("looking down the field it's a circle: every point is r = m v⊥ / (|q| B) from the axis (line 'circle')",
      max(abs(d / R_CLOSED - 1) for d in dist) < 1e-8)
x1 = next(s for t_, s in traj if abs(t_ - T) < h / 2)
claim("one turn later it's back over its start, moved one pitch 2π m v∥ / (|q| B) along the field (line 'payoff': circle plus drift)",
      abs(x1[0] / PITCH_CLOSED - 1) < 1e-9 and math.hypot(x1[1], x1[2]) < 1e-8 * R_CLOSED)
err = max(norm([a - b for a, b in zip(s[:3], closed(t_))]) for t_, s in traj)
claim("the simulation matches the closed-form helix to a millionth of the radius (independent check)", err < 1e-6 * R_CLOSED)
claim("kinetic energy is conserved: the magnetic push does no work",
      max(abs(0.5 * M * v * v / (0.5 * M * V0 * V0) - 1) for v in speeds) < 2e-9)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)

stride = STEPS_PER_TURN // SAMPLES_PER_TURN
rows = []
for t_, s in traj[::stride]:
    v, f = s[3:], force(s[3:])
    rows.append([round(c, 5) for c in to_world(s[:3])] + [round(c / norm(v), 5) for c in v] + [round(c / norm(f), 5) for c in f]
                + [round(norm(v) / 1000, 3)])
data = {
    "hz": SAMPLES_PER_TURN / (T * 1e9),               # samples per simulated ns
    "tEnd": TURNS * T * 1e9,                          # ns
    "periodNs": T * 1e9, "turns": TURNS,
    "rows": rows,                                     # [x, y, z (cm), v̂ (3), F̂ (3), |v| km/s]
    "r": R_CLOSED * 100, "pitch": PITCH_CLOSED * 100, "half": TURNS * PITCH_CLOSED * 100 / 2,
    "labels": {
        "speed": f"{V0 / 1000:,.0f} km/s", "drift": f"{vpar / 1000:,.0f} km/s",
        "r": f"radius {R_CLOSED * 1000:.1f} mm", "pitch": f"{PITCH_CLOSED * 100:.2f} cm per turn",
        "B": f"B = {BF * 1000:g} mT", "right": "90°", "v": "v", "F": "F",
    },
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"r = {R_CLOSED * 1000:.2f} mm, pitch = {PITCH_CLOSED * 100:.3f} cm, T = {T * 1e9:.2f} ns, v∥ = {vpar / 1000:.0f} km/s")
print(f"all {len(claims)} claims hold; wrote data.json ({len(rows)} samples)")
