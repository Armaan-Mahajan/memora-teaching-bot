"""lenz-magnet-tube-2: a magnet and a plain slug fall through the same copper pipe. Simulated in SI units, checked, exported in cm.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Model: the magnet is an N42 cylinder magnetised along its axis (N up), i.e. a sheet of current K = Br/μ0 round its side. Its
flux through a copper ring of radius a at height s changes at v · dΦ/dz, with dΦ/dz = K·[M(z + h/2) − M(z − h/2)] exactly
(M: mutual inductance of two coaxial loops, complete elliptic integrals by AGM). Each ring of the wall carries that emf over
its own resistance; the heat it makes is v²·k(y), so the drag is k(y)·v. k(y) is summed over the real, finite pipe. The pipe is
drawn to scale. Air is left out. Slow speeds: the currents' own field is tiny beside the magnet's (magnetic Reynolds number ≪ 1).
"""
import json, math, os, sys
import numpy as np

MU0, G = 4e-7 * math.pi, 9.81
SIGMA = 5.8e7                              # copper, S/m, 20 °C
BR, RHO = 1.30, 7500.0                     # N42 neodymium: remanence (T), density (kg/m³)
RM, HM = 0.012, 0.024                      # magnet radius, height (m); the slug has the same size and weight
RI, WALL, LEN = 0.018, 0.003, 0.30         # pipe: inner radius, wall, length (m)
BASE = 0.01                                # the pipe stands this far above the table (y = 0)
Y0 = BASE + LEN - HM / 2                   # released with its top level with the pipe's top
Y1 = HM / 2                                # lands on the table
MASS = RHO * math.pi * RM ** 2 * HM; KS = BR / MU0
NW, NS, HZ = 6, 600, 240


def ellip(m):
    """complete elliptic integrals K(m), E(m), m = k², by the arithmetic–geometric mean"""
    a, b, c = np.ones_like(m), np.sqrt(1 - m), np.sqrt(m); s = c * c / 2; p = 0.5
    for _ in range(12):
        a, b, c = (a + b) / 2, np.sqrt(a * b), (a - b) / 2; p *= 2; s = s + p * c * c
    K = math.pi / (2 * a); return K, K * (1 - s)


def mutual(r1, r2, z):
    m = 4 * r1 * r2 / ((r1 + r2) ** 2 + z ** 2); k = np.sqrt(m); K, E = ellip(m)
    return MU0 * np.sqrt(r1 * r2) * ((2 / k - k) * K - 2 / k * E)


def dflux(z, a, rm=RM, h=HM, ks=KS):
    """dΦ/dy of the magnet for a ring z above its centre: how fast the ring's upward flux changes per metre the magnet RISES"""
    return ks * (mutual(rm, a, z + h / 2) - mutual(rm, a, z - h / 2)) * -1


edges = np.linspace(RI, RI + WALL, NW + 1); radii = (edges[1:] + edges[:-1]) / 2; dr = WALL / NW
rings = BASE + (np.arange(NS) + 0.5) * LEN / NS; ds = LEN / NS


def drag(y): return sum(float(np.sum(dflux(rings - y, a) ** 2)) * SIGMA * dr * ds / (2 * math.pi * a) for a in radii)


ys = np.linspace(Y1 - 0.002, Y0 + 0.002, 700); ks = np.array([drag(y) for y in ys])
kk = lambda y: np.interp(y, ys, ks)


def fall(k, dt=5e-5):
    """RK4 from rest at Y0 to Y1 → (time, [[y, v, a]] at HZ, heat, final speed)"""
    f = lambda y, v: (-v, G - k(y) * v / MASS)
    y, v, t, nxt, heat, out = Y0, 0.0, 0.0, 0.0, 0.0, []
    while True:
        if t >= nxt - 1e-12: out.append([y, v]); nxt += 1 / HZ
        a1 = f(y, v); a2 = f(y + dt / 2 * a1[0], v + dt / 2 * a1[1]); a3 = f(y + dt / 2 * a2[0], v + dt / 2 * a2[1]); a4 = f(y + dt * a3[0], v + dt * a3[1])
        yn = y + dt / 6 * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]); vn = v + dt / 6 * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1])
        q = (y - Y1) / (y - yn) if yn <= Y1 else 1.0
        heat += q * dt * (k(y) * v * v + k(yn) * vn * vn) / 2
        if yn <= Y1: out.append([Y1, v + q * (vn - v)]); return t + q * dt, out, heat, v + q * (vn - v)
        y, v, t = yn, vn, t + dt


Tm, Sm, heat, vend = fall(kk); Ts, Ss, _, vs = fall(lambda y: 0.0)
mid = BASE + LEN / 2; k_mid = drag(mid); v_term = MASS * G / k_mid
amid = RI + WALL / 2
prof = [[round(z * 100, 3), float(-dflux(np.array([z]), amid)[0])] for z in np.linspace(-0.06, 0.06, 121)]
# current in a ring, + = anticlockwise from above: emf = −dΦ/dt, and the magnet moves at −v, so I ∝ +dΦ/dy
top = max(abs(p[1]) for p in prof)
cur = [[z, round(-i / top, 4)] for z, i in prof]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
rel = lambda a, b: abs(a - b) / abs(b)

small = 0.0005; m_dip = BR * math.pi * small ** 2 * (2 * small) / MU0; zz = np.linspace(-0.4, 0.4, 40001)
num = float(np.sum(dflux(zz, amid, small, 2 * small) ** 2)) * (zz[1] - zz[0]) * SIGMA * WALL / (2 * math.pi * amid)
dip = 45 / 1024 * MU0 ** 2 * m_dip ** 2 * SIGMA * WALL / amid ** 4
claim(f"the drag sum matches the textbook formula 45μ0²m²σw/(1024a⁴) for a tiny magnet in a long thin pipe: {num:.4e} vs {dip:.4e} N·s/m (within 0.5%)", rel(num, dip) < 5e-3)
claim(f"the plain slug falls through in {Ts:.3f} s = √(2h/g) = {math.sqrt(2 * (Y0 - Y1) / G):.3f} s: about a quarter of a second (line 'slug')",
      rel(Ts, math.sqrt(2 * (Y0 - Y1) / G)) < 1e-3 and abs(Ts - 0.25) < 0.015)
Tq = float(np.sum((kk(np.linspace(Y1, Y0, 20001))[1:] + kk(np.linspace(Y1, Y0, 20001))[:-1]) / 2) * (Y0 - Y1) / 20000 / (MASS * G))
claim(f"the magnet takes {Tm:.2f} s; the balance-of-forces integral ∫k/(mg)dy gives {Tq:.2f} s (within 3%)", rel(Tm, Tq) < 0.03)
claim(f"that is about three seconds, {Tm / Ts:.0f} times the slug (line 'answer')", 2.9 < Tm < 3.2)
claim("energy: gravity's work = heat in the copper + motion left at the end (within 0.5%)", rel(heat + MASS * vend ** 2 / 2, MASS * G * (Y0 - Y1)) < 5e-3)
claim(f"steady mid-pipe speed {v_term * 100:.1f} cm/s: the simulation at mid-pipe agrees (within 1%)", rel(min(Sm, key=lambda r: abs(r[0] - mid))[1], v_term) < 0.01)
t95 = next(i for i, r in enumerate(Sm) if r[1] >= 0.95 * MASS * G / kk(r[0])) / HZ
claim(f"the push matches the weight almost at once: 95% of the balance speed within {t95 * 1000:.0f} ms (line 'level')", t95 < 0.1)
steady = [r[1] for r in Sm if BASE + 0.05 < r[0] < BASE + LEN - 0.05]
claim(f"and the speed stays level: within 2% all along the middle 20 cm (line 'level')", (max(steady) - min(steady)) / v_term < 0.02)
below, above = [c for c in cur if -5 <= c[0] <= -0.5], [c for c in cur if 0.5 <= c[0] <= 5]
claim("rings below carry current clockwise from above (their field points down, against the arriving N-up magnet: they push it up); rings above, the other way (they pull it back) (line 'push')",
      all(c[1] < 0 for c in below) and all(c[1] > 0 for c in above))
half = float(np.sum(dflux(rings[rings < mid] - mid, amid) ** 2) / np.sum(dflux(rings - mid, amid) ** 2))
claim(f"at mid-pipe both halves act upward, half each: every ring's share of the drag is a square, so none pushes down ({half:.3f} from below) (line 'push')", abs(half - 0.5) < 1e-6)
rm_ = MU0 * SIGMA * WALL * v_term
claim(f"the currents' own field is negligible: μ0σwv = {rm_:.3f} ≪ 1", rm_ < 0.05)

for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims): print("claims failed; data.json not written"); sys.exit(1)

cm = 100.0
def arc(r, a0, a1, n): return [[round(r * math.sin(a0 + (a1 - a0) * i / n), 4), round(r * math.cos(a0 + (a1 - a0) * i / n), 4)] for i in range(n + 1)]   # [x, z], angle from the camera side
OPEN = math.radians(62); ri, ro, rm, hm = RI * cm, (RI + WALL) * cm, RM * cm, HM * cm
wallT = ro - ri
def disc(r, y): return [[[round(q * x, 4), y, round(q * z, 4)] for x, z in arc(r, 0, 2 * math.pi, 48)] for q in (0, 1)]
data = {
    "hz": HZ, "Tm": Tm, "Ts": Ts, "fall": [[round(y * cm, 4), round(v * cm, 3)] for y, v in Sm], "slug": [[round(y * cm, 4), round(v * cm, 2)] for y, v in Ss],
    "vterm": v_term * cm, "ymid": mid * cm, "pipe": {"y0": BASE * cm, "y1": (BASE + LEN) * cm, "ri": ri, "ro": ro, "mean": (ri + ro) / 2, "h": LEN * cm},
    "magnet": {"r": rm, "h": hm}, "current": cur,
    "outer": arc(ro, OPEN, 2 * math.pi - OPEN, 60), "inner": arc(ri, OPEN, 2 * math.pi - OPEN, 60),
    "lips": [[arc(ri, a, a, 1)[0], arc(ro, a, a, 1)[0]] for a in (OPEN, 2 * math.pi - OPEN)],
    "ring": arc((ri + ro) / 2, 0, 2 * math.pi, 72), "round": arc(rm, 0, 2 * math.pi, 48),
    "labels": {"slug": f"{Ts:.2f} s", "magnet": f"{Tm:.2f} s", "speed": f"{v_term * cm:.0f} cm/s", "force": f"{MASS * G:.2f} N", "pipe": f"{LEN * cm:.0f} cm copper pipes"},
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f: json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json (mass {MASS * 1000:.0f} g, k {k_mid:.2f} N·s/m)")
