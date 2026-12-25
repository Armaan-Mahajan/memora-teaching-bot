"""fallen-line-step-voltage: the ground's voltage around a live wire end, and what a step across it spans.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Model: a current I leaves the wire's end into even soil of resistivity RHO through a half-ball contact of radius R0. By
symmetry it crosses the half-sphere 2πr² at every distance, so E = RHO·I/(2πr²) and V(r) = RHO·I/(2πr) (0 V far away).
World units: metres, x right, y up, z towards the viewer; the real ground is flat, its voltage is drawn as height.
Values are the voltage of the bare ground (open circuit), as step voltage is usually quoted.
"""
import json, math, os, sys

I, RHO, R0 = 100.0, 100.0, 0.6               # A, Ω·m, m
STEP, NEAR = 0.8, 2.0                        # m: the stride, and where the nearer foot stands
VPM = 1000.0                                 # drawing: volts per metre of height
RMAX = 5.0
V = lambda r: RHO * I / (2 * math.pi * max(r, R0))
Y = lambda r: V(r) / VPM


def V_num(r, far=4000.0, n=20000):
    """a second way: integrate the field inwards from far away (Simpson in log r), plus the tail beyond"""
    a, b = math.log(r), math.log(far); h = (b - a) / n
    f = lambda u: RHO * I / (2 * math.pi * math.exp(2 * u)) * math.exp(u)
    s = f(a) + f(b) + 4 * sum(f(a + h * k) for k in range(1, n, 2)) + 2 * sum(f(a + h * k) for k in range(2, n, 2))
    return s * h / 3 + V(far)


mixhex = lambda a, b, k: "#" + "".join(f"{round(int(a[i:i+2], 16) + (int(b[i:i+2], 16) - int(a[i:i+2], 16)) * k):02x}" for i in (1, 3, 5))
STOPS = [(0.0, "#1e4fd0"), (0.35, "#6d5cf0"), (0.68, "#e58a3a"), (1.0, "#fbbf24")]
def colour(r):
    k = math.log(V(r) / V(RMAX)) / math.log(V(R0) / V(RMAX))
    for (k0, c0), (k1, c1) in zip(STOPS, STOPS[1:]):
        if k <= k1 + 1e-9: return mixhex(c0, c1, max(0, (k - k0) / (k1 - k0)))
    return STOPS[-1][1]


radii = [0.02, 0.3, R0] + [R0 * (RMAX / R0) ** (k / 26) for k in range(1, 27)]
NA = 73
grid = [[[round(r * math.cos(2 * math.pi * j / (NA - 1)), 4), round(Y(r), 4), round(r * math.sin(2 * math.pi * j / (NA - 1)), 4)]
         for j in range(NA)] for r in radii]
colors = [[colour(r)] * NA for r in radii]
rings = []
for v in (1200, 800, 600, 400):
    r = RHO * I / (2 * math.pi * v)
    rings.append({"v": f"{v} V", "r": round(r, 4), "path": [[round(r * math.cos(2 * math.pi * k / 72), 4), round(v / VPM, 4), round(r * math.sin(2 * math.pi * k / 72), 4)] for k in range(73)]})

# ── the walker: feet on the ground at every stage of the step (q 0 → 1), knees by two-link geometry ───────────────────
THIGH, SHIN, SIDE = 0.56, 0.54, 0.12
def knee(hip, foot):
    d = [foot[i] - hip[i] for i in range(3)]; L = math.sqrt(sum(x * x for x in d)); L = min(L, THIGH + SHIN - 1e-6)
    a = (THIGH ** 2 - SHIN ** 2 + L * L) / (2 * L); h = math.sqrt(max(0, THIGH ** 2 - a * a))
    u = [x / L for x in d]; f = [1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]]          # knees bend forwards (+x)
    n = math.sqrt(sum(x * x for x in f)); return [hip[i] + a * u[i] + h * f[i] / n for i in range(3)]

walk = []
NQ = 41
for k in range(NQ):
    q = k / (NQ - 1); e = q * q * (3 - 2 * q)
    side = SIDE * (1 - e)
    A = [NEAR, 0.0, side]; B = [NEAR + STEP * e, 0.0, -side]
    ra, rb = math.hypot(A[0], A[2]), math.hypot(B[0], B[2])
    A[1], B[1] = Y(ra), Y(rb) + 0.1 * math.sin(math.pi * q)
    hip = [(A[0] + B[0]) / 2, min(A[1] + 1.05, Y(rb) + 1.07 - 0.06 * e), 0.0]
    walk.append({"A": A, "B": B, "kA": knee(hip, A), "kB": knee(hip, B), "hip": hip,
                 "va": V(ra), "vb": V(rb), "la": f"{V(ra):.0f} V", "lb": f"{V(rb):.0f} V",
                 "gap": f"{V(ra) - V(rb):.0f} V"})
r5 = lambda o: [r5(x) for x in o] if isinstance(o, list) else ({k: r5(v) for k, v in o.items()} if isinstance(o, dict) else (round(o, 4) if isinstance(o, float) else o))

# ── the current in the soil: carriers drift at a speed ∝ current density ∝ 1/r², so r³ grows evenly with time ─────────
flow = [round((R0 ** 3 + (RMAX ** 3 - R0 ** 3) * k / 200) ** (1 / 3), 4) for k in range(201)]

# ── the wire: its free end drops 4 m to the ground ────────────────────────────────────────────────────────────────────
G, DROP = 9.81, 4.0
TF = math.sqrt(2 * DROP / G); HZ = 60
def fall_num(dt=1e-4):
    y, v, t = DROP, 0.0, 0.0
    while y > 0: v -= G * dt; y += v * dt; t += dt
    return t
fall = [round(max(0.0, DROP - G * (k / HZ) ** 2 / 2), 4) for k in range(int(TF * HZ) + 1)] + [0.0]
wire = [[round(-6.4 * (1 - u) ** 1.0, 4), round(2.3 * (1 - u) ** 1.7, 4), round(-1.6 * (1 - u), 4)] for u in [k / 24 for k in range(25)]]
lift = [round(1 - (1 - k / 24) ** 2, 4) for k in range(25)]     # how much of the free end's height each point of the wire shares

gap = V(NEAR) - V(NEAR + STEP)
claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim("V(r) = ρI/2πr matches the field integrated from far away, at 2 m and 2.8 m (to 0.01%)",
      all(abs(V_num(r) / V(r) - 1) < 1e-4 for r in (NEAR, NEAR + STEP)))
claim(f"a 0.8 m step starting 2 m away spans 227 V with 100 A into 100 Ω·m soil (line 'gap'): {gap:.1f} V", round(gap) == 227)
claim(f"the nearer foot is at about eight hundred volts (line 'feet'): {V(NEAR):.0f} V", abs(V(NEAR) - 800) < 10)
claim(f"the farther foot is under six hundred (line 'feet'): {V(NEAR + STEP):.0f} V", 550 < V(NEAR + STEP) < 600)
claim("the voltage only drops with distance (line 'why')", all(V(a) > V(b) for a, b in zip(radii[2:], radii[3:])))
claim("the same current crosses every half-sphere (line 'why': it spreads, none is lost)",
      all(abs((V(r - 1e-5) - V(r + 1e-5)) / 2e-5 / RHO * 2 * math.pi * r * r - I) < 1e-3 for r in (1, 2, 3, 4)))
claim("the walker's near foot is the higher one in voltage all through the step (line 'legs': up that leg, down the other)",
      all(w["va"] >= w["vb"] - 1e-9 for w in walk))
claim("feet side by side, the same distance out: no gap (line 'together')", abs(walk[0]["va"] - walk[0]["vb"]) < 1e-9)
claim(f"even one foot 5 cm nearer than the other, the gap is under a tenth of the step's (line 'together': almost): {V(2) - V(2.05):.0f} V",
      (V(2) - V(2.05)) < 0.1 * gap)
claim("the drawn step is the stated one: feet at 2.0 m and 2.8 m, 227 V on the label",
      abs(walk[-1]["A"][0] - 2) < 1e-9 and abs(walk[-1]["B"][0] - 2.8) < 1e-9 and walk[-1]["gap"] == "227 V")
claim("the legs reach the ground at every stage", all(math.dist(w["hip"], w[f]) <= THIGH + SHIN for w in walk for f in "AB"))
claim("the wire's fall matches a step-by-step simulation (to 1 ms)", abs(fall_num() - TF) < 1e-3)

data = {"r0": R0, "rmax": RMAX, "top": Y(R0), "grid": grid, "colors": colors, "rings": rings, "walk": r5(walk),
        "flow": flow, "flowY": [round(Y(r), 4) for r in flow], "wire": wire, "lift": lift, "fall": fall, "fallHz": HZ, "fallT": TF,
        "labels": {"gapName": "foot to foot", "setup": f"{STEP:g} m step, starting {NEAR:g} m away", "soil": f"{I:.0f} A into {RHO:.0f} Ω·m soil",
                   "height": "height = voltage", "none": "≈ 0 V", "shuffle": ["already close? shuffle away,", "feet together, on the ground"]}}

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed: print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
