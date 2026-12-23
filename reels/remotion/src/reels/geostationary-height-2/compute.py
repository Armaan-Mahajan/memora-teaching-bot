"""geostationary-height-2: orbits, a fall and the Earth's turn, computed and checked, written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
World units: 1 = Earth's equatorial radius. y = north. An angle th on the equator is the point (cos th, 0, -sin th), so
growing th is eastward: anticlockwise seen from above the north pole. Everything is seen from space, not from the ground.
"""
import json, math, os, sys

GM = 3.986004418e14        # m^3/s^2 (WGS 84)
RE = 6_378_137.0           # m, equatorial radius (WGS 84)
DAY = 86164.0905           # s, one turn of the Earth against the stars (sidereal day)

period = lambda r: 2 * math.pi * math.sqrt(r ** 3 / GM)
speed = lambda r: math.sqrt(GM / r)
R = (GM * DAY ** 2 / (4 * math.pi ** 2)) ** (1 / 3)
H = R - RE

def orbit(r, T, n=20000):
    """RK4 round a circle: start on the equator with the circular speed; returns the end state and the worst radius error"""
    dt = T / n; s = [r, 0.0, 0.0, speed(r)]; worst = 0.0
    def f(q):
        d = (q[0] ** 2 + q[1] ** 2) ** 1.5; return [q[2], q[3], -GM * q[0] / d, -GM * q[1] / d]
    for _ in range(n):
        k1 = f(s); k2 = f([a + dt / 2 * b for a, b in zip(s, k1)]); k3 = f([a + dt / 2 * b for a, b in zip(s, k2)])
        k4 = f([a + dt * b for a, b in zip(s, k3)])
        s = [a + dt / 6 * (p + 2 * q + 2 * u + v) for a, p, q, u, v in zip(s, k1, k2, k3, k4)]
        worst = max(worst, abs(math.hypot(s[0], s[1]) / r - 1))
    return s, worst

# the fall: stopped dead at R, straight down (RK4), sampled every 60 s until it reaches the surface
def fall(dt=1.0):
    r, v, t = R, 0.0, 0.0; rows = [[R / RE]]
    g = lambda x: -GM / x ** 2
    while True:
        k1r, k1v = v, g(r); k2r, k2v = v + dt / 2 * k1v, g(r + dt / 2 * k1r)
        k3r, k3v = v + dt / 2 * k2v, g(r + dt / 2 * k2r); k4r, k4v = v + dt * k3v, g(r + dt * k3r)
        nr, nv = r + dt / 6 * (k1r + 2 * k2r + 2 * k3r + k4r), v + dt / 6 * (k1v + 2 * k2v + 2 * k3v + k4v)
        if nr <= RE:
            t += dt * (r - RE) / (r - nr); rows.append([1.0]); return t, rows
        r, v, t = nr, nv, t + dt
        if round(t) % 60 == 0: rows.append([round(r / RE, 5)])
Tfall, fallRows = fall()
u = RE / R                 # closed form for a straight fall from rest at R down to RE
Tclosed = math.sqrt(R ** 3 / (2 * GM)) * (math.acos(math.sqrt(u)) + math.sqrt(u * (1 - u)))

LOW, MIDS = 400e3, [10_000e3, 20_200e3]
def hm(sec):
    m = round(sec / 60); return f"{m // 60} h {m % 60:02d} min" if m >= 120 else f"{m} min"

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim(f"one lap per turn of the Earth needs r = 42,164 km ({R / 1e3:.1f})", round(R / 1e3) == 42164)
claim(f"that is 35,786 km above the equator ({H / 1e3:.1f}), near thirty-six thousand (line 'match')", round(H / 1e3) == 35786)
end, worst = orbit(R, DAY)
claim("RK4 for one sidereal day comes back to where it started, on a circle (independent check of r)",
      math.hypot(end[0] - R, end[1]) / R < 1e-6 and worst < 1e-8)
claim(f"its speed is about three kilometres a second ({speed(R):.0f} m/s) (line 'hook')", abs(speed(R) - 3000) < 100)
claim("over the equator its angle always equals the ground's, so it stays over one spot (lines 'hook', 'payoff')",
      abs(2 * math.pi / period(R) - 2 * math.pi / DAY) < 1e-15)
claim(f"stopped, it falls to the surface in about four hours ({Tfall / 3600:.2f} h; closed form {Tclosed / 3600:.2f} h) (line 'fall')",
      abs(Tfall - Tclosed) < 1 and abs(Tfall / 3600 - 4) < 0.25)
claim(f"400 km up, a lap takes about ninety minutes ({period(RE + LOW) / 60:.1f}) (line 'low')", abs(period(RE + LOW) / 60 - 90) < 5)
claim("the low satellite goes round faster than the ground, so it runs ahead (line 'low')", period(RE + LOW) < DAY)
claim("higher laps take longer (line 'high')", period(RE + LOW) < period(RE + MIDS[0]) < period(RE + MIDS[1]) < period(R))

# drawing data: the globe (lat rows × lon columns; alternate 30° gores in two blues so its turn shows), a unit ring
NLAT, NGORE, SUB = 25, 12, 5
grid, cols = [], []
for i in range(NLAT):
    la = math.pi / 2 - math.pi * i / (NLAT - 1); row, c = [], []
    for g in range(NGORE):
        for j in range(SUB + 1):
            lo = 2 * math.pi * (g + j / SUB) / NGORE
            row.append([round(math.cos(la) * math.cos(lo), 5), round(math.sin(la), 5), round(-math.cos(la) * math.sin(lo), 5)])
            c.append("#3b82f6" if g % 2 else "#1d4ed8")
    grid.append(row); cols.append(c)
ring = [[round(math.cos(2 * math.pi * k / 180), 5), 0, round(-math.sin(2 * math.pi * k / 180), 5)] for k in range(181)]

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
orb = lambda h: {"r": (RE + h) / RE, "hours": period(RE + h) / 3600, "height": f"{h / 1e3:,.0f} km", "lap": hm(period(RE + h))}
data = {"globe": grid, "globeColors": cols, "ring": ring, "day": DAY / 3600,
        "low": orb(LOW), "mids": [orb(h) for h in MIDS], "geo": orb(H),
        "fall": {"rows": fallRows, "perHour": 60, "hours": Tfall / 3600, "label": f"{Tfall / 3600:.1f} hours"},
        "rates": {"fall": 2, "low": 1 / 3, "high": 3},                         # simulated hours per second of video
        "labels": {"speed": f"{speed(R) / 1e3:.2f} km/s", "turn": hm(DAY),
                   "rates": {"fall": "1 s = 2 hours", "low": "1 s = 20 minutes", "high": "1 s = 3 hours"}},
        "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
