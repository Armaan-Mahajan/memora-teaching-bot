"""kepler-equal-areas-2: every orbit point, wedge, arrow and number the reel shows is simulated or computed here, checked,
and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Units: the Sun at the origin, the orbit's half-long-axis a = 1, eccentricity e = 0.6, GM = 6.25 (so the closest
distance is 0.4, the farthest 1.6, and distance × sideways speed = 2). Time is simulated time; the reel shows it as
twelfths of the planet's year. The orbit is integrated with RK4 from the force alone (pull = GM / r², pointing at the
Sun) and checked against Kepler's closed forms: the ellipse r(θ) = a(1 − e²)/(1 + e cos θ) and the period 2π √(a³/GM).
"""
import json, math, os, sys

GM, A, E = 6.25, 1.0, 0.6
RP, RA = A * (1 - E), A * (1 + E)                      # closest (perihelion) and farthest (aphelion) distance
VP = math.sqrt(GM * (1 + E) / (A * (1 - E)))           # vis-viva at perihelion
T = 2 * math.pi * math.sqrt(A ** 3 / GM)               # Kepler's third law (closed form), checked against the simulation
N = 24000                                              # RK4 steps per orbit
HZ = 240                                               # samples per simulated time unit, for playback


def acc(x, y):
    r3 = (x * x + y * y) ** 1.5; return -GM * x / r3, -GM * y / r3


def rk4(s, h):
    def f(s): ax, ay = acc(s[0], s[1]); return (s[2], s[3], ax, ay)
    k1 = f(s); k2 = f([s[i] + h / 2 * k1[i] for i in range(4)]); k3 = f([s[i] + h / 2 * k2[i] for i in range(4)])
    k4 = f([s[i] + h * k3[i] for i in range(4)])
    return [s[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) for i in range(4)]


# start at perihelion (on +x), moving anticlockwise; integrate slightly more than one orbit
h = T / N
state = [RP, 0.0, 0.0, VP]; traj = [(0.0, *state)]
for i in range(int(N * 1.1)):
    state = rk4(state, h); traj.append(((i + 1) * h, *state))


def at(t):
    """state at simulated time t (0 ≤ t ≤ 1.1 T), linear between RK4 steps (h is tiny)"""
    i = min(int(t / h), len(traj) - 2); k = (t - traj[i][0]) / h
    return [traj[i][j] + (traj[i + 1][j] - traj[i][j]) * k for j in range(1, 5)]


def shoelace(poly):
    return sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly))) / 2


# twelve wedges of a twelfth of the year each; wedge 0 is centred on perihelion, wedge 6 on aphelion
W = 12
def wedge(k, n=60):
    t0 = (k - 0.5) * T / W
    pts = [at((t0 + T * j / (W * n)) % T)[:2] for j in range(n + 1)]
    return [[0.0, 0.0]] + pts
wedges = [wedge(k, 80) for k in range(W)]             # drawn
fine = [wedge(k, 1200) for k in range(W)]             # measured: 1200 points per wedge, so the chords don't shave the area
areas = [shoelace(w) for w in fine]
orbit_area = math.pi * A * A * math.sqrt(1 - E * E)

def centroid(poly):
    a = shoelace(poly); n = len(poly)
    cx = sum((poly[i][0] + poly[(i + 1) % n][0]) * (poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1]) for i in range(n)) / (6 * a)
    cy = sum((poly[i][1] + poly[(i + 1) % n][1]) * (poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1]) for i in range(n)) / (6 * a)
    return cx, cy


# playback samples: one orbit from the start of wedge 0 (t = −T/24), rows [x, y, vx, vy], sample i at i / HZ
t_start = -0.5 * T / W
n_s = int(math.ceil(T * HZ)) + 1
samples = [[round(v, 6) for v in at((t_start + i / HZ) % T)] for i in range(n_s)]
outline = [[round(v, 5) for v in at(T * j / 360)[:2]] for j in range(360)]

# the pull at eight evenly timed points: a vector from the planet toward the Sun (drawn length fixed: direction is the claim)
pulls = []
for j in range(8):
    x, y, vx, vy = at(T * j / 8); r = math.hypot(x, y); pulls.append({"at": [x, y], "to": [x - 0.22 * x / r, y - 0.22 * y / r]})

# perihelion and aphelion: distance and speed (at these two points the velocity is all sideways)
peri, aph = at(0.0), at(T / 2)
rp, ra = math.hypot(peri[0], peri[1]), math.hypot(aph[0], aph[1])
vp, va = math.hypot(peri[2], peri[3]), math.hypot(aph[2], aph[3])
ARROW = 0.11                                            # drawn speed arrow length per unit of speed (plane units)

hs = [x * vy - y * vx for (_, x, y, vx, vy) in traj[:N + 1]]                  # distance × sideways speed, all along
en = [0.5 * (vx * vx + vy * vy) - GM / math.hypot(x, y) for (_, x, y, vx, vy) in traj[:N + 1]]
torque = max(abs(x * acc(x, y)[1] - y * acc(x, y)[0]) / (math.hypot(x, y) * math.hypot(*acc(x, y))) for (_, x, y, _a, _b) in traj[:N + 1:50])

# the first return to perihelion: y crosses 0 going up, after half an orbit
ret = next(traj[i][0] - traj[i][2] * h / (traj[i + 1][2] - traj[i][2]) for i in range(N // 2, len(traj) - 1) if traj[i][2] < 0 <= traj[i + 1][2])

ratio_r, ratio_v = ra / rp, vp / va
fmt = lambda v: f"{v:.3f}"
data = {
    "T": T, "hz": HZ, "W": W, "samples": samples, "outline": outline,
    "wedges": [[[round(x, 5), round(y, 5)] for x, y in w] for w in wedges],
    "pulls": [{"at": [round(v, 5) for v in p["at"]], "to": [round(v, 5) for v in p["to"]]} for p in pulls],
    "peri": [round(peri[0], 5), round(peri[1], 5)], "aph": [round(aph[0], 5), round(aph[1], 5)],
    "periV": [round(peri[0], 5), round(peri[1] + ARROW * vp, 5)], "aphV": [round(aph[0], 5), round(aph[1] - ARROW * va, 5)],
    "labels": {
        "area": fmt(areas[0]), "areaFar": fmt(areas[6]),
        "dist": [f"{rp:.1f}", f"{ra:.1f}"], "speed": [f"{vp:g}", f"{va:g}"],
        "prod": [f"{rp * vp:.0f}", f"{ra * va:.0f}"],
        "twelfth": "1/12 year",
        "across": f"{torque:.0f}",
    },
    "areaAt": [[round(v, 5) for v in centroid(fine[k])] for k in (0, 6)],
    "distAt": [[round(rp / 2, 5), 0.0], [round(-ra / 2, 5), 0.0]],
}
data["labels"]["prodStr"] = [f"{data['labels']['dist'][0]} × {data['labels']['speed'][0]} = {data['labels']['prod'][0]}",
                             f"{data['labels']['dist'][1]} × {data['labels']['speed'][1]} = {data['labels']['prod'][1]}"]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-9: abs(a - b) <= e * max(1, abs(b))

claim("the simulated orbit returns to perihelion after Kepler's period 2π√(a³/GM)", close(ret, T, 1e-6))
claim("the simulated orbit is the ellipse r = a(1 − e²)/(1 + e cos θ), to 1e-6",
      max(abs(math.hypot(x, y) - A * (1 - E * E) / (1 + E * math.cos(math.atan2(y, x)))) for (_, x, y, _a, _b) in traj[:N + 1]) < 1e-6)
claim("energy is conserved along the simulated orbit (to 1e-8)", max(en) - min(en) < 1e-8)
claim("the pull points straight at the Sun: it has no part across the Sun–planet line (line 'pull', 'across')", torque < 1e-12)
claim("distance × sideways speed is the same all round the orbit (to 1e-8) (line 'product')", max(hs) - min(hs) < 1e-8 and close(hs[0], 2.0, 1e-9))
claim("all twelve wedges (a twelfth of the year each) have the same area, to 1e-4 (lines 'hook', 'payoff')",
      max(areas) - min(areas) < 1e-4 * areas[0])
claim("the twelve wedges add up to the whole orbit, πab", close(sum(areas), orbit_area, 1e-4))
claim("each wedge is a twelfth of the orbit's area: half of distance × sideways speed, times a twelfth of the year (line 'payoff')",
      close(areas[0], 0.5 * hs[0] * T / W, 1e-4))
claim("the drawn wedges (80 points) are within 0.1% of the measured ones", all(close(shoelace(w), a, 1e-3) for w, a in zip(wedges, areas)))
claim("the near wedge and the far wedge show the same area label (line 'same')", data["labels"]["area"] == data["labels"]["areaFar"])
claim("the near wedge is short and fat, the far one long and thin (lines 'near', 'far')",
      max(math.hypot(*p) for p in wedges[0]) < 0.55 and max(math.hypot(*p) for p in wedges[6]) > 1.5
      and math.dist(wedges[0][1], wedges[0][-1]) > 2.5 * math.dist(wedges[6][1], wedges[6][-1]))
claim("at the near end it's a quarter as far out, and four times faster (line 'close')", close(ratio_r, 4, 1e-6) and close(ratio_v, 4, 1e-6))
claim("at perihelion and aphelion the velocity is all sideways (perpendicular to the Sun line)",
      abs(peri[0] * peri[2] + peri[1] * peri[3]) < 1e-6 and abs(aph[0] * aph[2] + aph[1] * aph[3]) < 1e-6)
claim("the products on screen agree: 0.4 × 5 = 1.6 × 1.25 = 2, the same as all round the orbit (line 'product': two, both times)",
      data["labels"]["prod"][0] == data["labels"]["prod"][1] == "2" and close(rp * vp, 2, 1e-6) and close(ra * va, 2, 1e-6)
      and data["labels"]["dist"] == ["0.4", "1.6"] and data["labels"]["speed"] == ["5", "1.25"])
claim("the planet races near the Sun and crawls far out (line 'hook'): the fastest and slowest speeds differ 4×",
      close(max(math.hypot(r[3], r[4]) for r in traj[:N + 1]) / min(math.hypot(r[3], r[4]) for r in traj[:N + 1]), 4, 1e-6))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json  (area {areas[0]:.5f} each, T {T:.5f}, rp {rp:.4f} ra {ra:.4f} vp {vp:.4f} va {va:.4f})")
