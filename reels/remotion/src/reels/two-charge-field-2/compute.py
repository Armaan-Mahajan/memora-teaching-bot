"""two-charge-field-2: the field around a + and a − charge, built up arrow by arrow, then traced as field lines in 3D.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Units: k = 1, q = ±1, lengths in world units (kit/cam3d.ts, y up). + at (−A, 0, 0), − at (+A, 0, 0).
E(r) = Σ q_i (r − r_i) / |r − r_i|³ (Coulomb, k q / r² along the line from the charge).
Field lines: dr/ds = E / |E|, integrated with RK4 (step H) from a small sphere round + until they reach the small sphere
round − (or leave a box). Checked a second, independent way: along a line of this field, cos θ₊ − cos θ₋ is constant
(θ = angle at each charge from the +x axis), the flux invariant of a ± pair.
Arrows are drawn S world units per unit of field. All arrows live in the z = 0 plane, so they face the camera.
"""
import json, math, os, sys

A = 1.0                     # half the separation
QP, QM = [-A, 0.0, 0.0], [A, 0.0, 0.0]
EPS = 0.16                  # lines start / end on a sphere this big round each charge (the charge's ball)
H = 0.004                   # RK4 step (world units of arc length)
S = 1.5                     # arrow length per unit field (the single-charge arrows)
S2 = 2.6                    # arrow length per unit field at the probe (a separate, larger scale: those fields are weaker)
POLAR = [30, 60, 90, 120]   # start angles of the field lines from the + → − direction (degrees)
NAZ = 6                     # field lines per start angle, round the axis
RADIAL = 22                 # straight field lines drawn for one charge alone
R1 = 0.9                    # "twice as far": arrows at R1 and 2·R1 straight up from +
PROBE = [0.0, 1.0, 0.0]     # the point where the two arrows are added (on the plane halfway between)
BOX = 4.5

def add(a, b, k=1.0): return [a[i] + k * b[i] for i in range(3)]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def norm(a): return math.sqrt(sum(x * x for x in a))
def scale(a, k): return [x * k for x in a]
def dot(a, b): return sum(a[i] * b[i] for i in range(3))

def e_from(r, at, q):
    d = sub(r, at); n = norm(d); return scale(d, q / n ** 3)
def E(r): return add(e_from(r, QP, 1.0), e_from(r, QM, -1.0))
def dirE(r): e = E(r); n = norm(e); return scale(e, 1 / n)

def trace(d0):
    r = add(QP, d0, EPS); pts = [r]
    for _ in range(200000):
        k1 = dirE(r); k2 = dirE(add(r, k1, H / 2)); k3 = dirE(add(r, k2, H / 2)); k4 = dirE(add(r, k3, H))
        r = [r[i] + H / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) for i in range(3)]; pts.append(r)
        if norm(sub(r, QM)) <= EPS: return pts, True
        if max(abs(x) for x in r) > BOX: return pts, False
    return pts, False

def start_dir(polar_deg, az):
    p = math.radians(polar_deg)
    return [math.cos(p), math.sin(p) * math.cos(az), math.sin(p) * math.sin(az)]

lines, ended, inv_dev = [], [], 0.0
def invariant(r):
    a, b = sub(r, QP), sub(r, QM)
    return a[0] / norm(a) - b[0] / norm(b)
for pd in POLAR:
    for k in range(NAZ):
        az = 2 * math.pi * k / NAZ + (math.pi / NAZ if pd in (60, 120) else 0.0)
        pts, ok = trace(start_dir(pd, az)); ended.append(ok)
        c0 = invariant(pts[0]); inv_dev = max(inv_dev, max(abs(invariant(p) - c0) for p in pts))
        step = max(1, len(pts) // 90)
        lines.append({"polar": pd, "pts": [p for p in pts[::step]] + [pts[-1]]})

# the line through the probe: cos θ₊ − cos θ₋ is √2 at the probe, and cos α + 1 at the start → cos α = √2 − 1
ALPHA = math.degrees(math.acos(math.sqrt(2) - 1))
probe_pts, probe_ok = trace(start_dir(ALPHA, 0.0))
probe_miss = min(norm(sub(p, PROBE)) for p in probe_pts)

# one charge alone: straight lines out, spread evenly over the sphere (golden spiral)
radial = []
for i in range(RADIAL):
    z = 1 - 2 * (i + 0.5) / RADIAL; rr = math.sqrt(1 - z * z); ph = i * math.pi * (3 - math.sqrt(5))
    radial.append([rr * math.cos(ph), z, rr * math.sin(ph)])
RLEN = 2.1

# arrows
up = [0.0, 1.0, 0.0]
UL, UR = [-0.5, math.sqrt(3) / 2, 0.0], [0.5, math.sqrt(3) / 2, 0.0]   # two rays from +, so the arrows don't overlap
near, far = add(QP, UL, R1), add(QP, UR, 2 * R1)
e_near, e_far = e_from(near, QP, 1.0), e_from(far, QP, 1.0)
e_p, e_m = e_from(PROBE, QP, 1.0), e_from(PROBE, QM, -1.0); e_sum = add(e_p, e_m)

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim("one charge: the field points straight out from + (E parallel to r − r₊)", all(abs(dot(e_from(add(QP, d, 1.3), QP, 1), d) / norm(e_from(add(QP, d, 1.3), QP, 1)) - 1) < 1e-12 for d in radial))
claim(f"twice as far, a quarter as strong: |E| at {2 * R1} is {norm(e_far) / norm(e_near):.4f} of |E| at {R1}", abs(norm(e_far) / norm(e_near) - 0.25) < 1e-12)
claim("the negative charge's field points in, toward −", dot(e_from([A, 1.0, 0.0], QM, -1.0), sub(QM, [A, 1.0, 0.0])) > 0)
claim("at the probe, E is the sum of the two arrows (Coulomb from each charge)", norm(sub(E(PROBE), e_sum)) < 1e-12)
claim("at the probe (halfway plane) the sum points straight across, along + → −, though neither arrow does",
      abs(e_sum[1]) < 1e-12 and abs(e_sum[2]) < 1e-12 and e_sum[0] > 0 and abs(e_p[1]) > 0.3 * norm(e_p) and abs(e_m[1]) > 0.3 * norm(e_m))
claim(f"following the arrows from the probe: the line through it leaves + at {ALPHA:.1f}° and ends on − (misses the probe by {probe_miss:.1e})",
      probe_ok and probe_miss < 0.005)
claim(f"all {len(lines)} traced lines leave + and end on −", all(ended) and len(lines) == len(POLAR) * NAZ)
claim(f"independent check: cos θ₊ − cos θ₋ stays constant along every line (max drift {inv_dev:.1e})", inv_dev < 2e-3)
# the same shape all the way round the axis: a line traced at another azimuth is the rotation of the first
def rot(p, a): return [p[0], p[1] * math.cos(a) - p[2] * math.sin(a), p[1] * math.sin(a) + p[2] * math.cos(a)]
base = trace(start_dir(90, 0.0))[0]; other = trace(start_dir(90, 2.0))[0]
claim("turned round the + − axis the picture is unchanged: the line started at azimuth 2 rad is the azimuth-0 line rotated",
      len(base) == len(other) and max(norm(sub(rot(p, 2.0), q)) for p, q in zip(base, other)) < 1e-6)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
ext = [max(abs(p[i]) for l in lines for p in l["pts"]) for i in range(3)]
print(f"field lines reach |x| {ext[0]:.2f}, |y| {ext[1]:.2f}, |z| {ext[2]:.2f}")
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
r4 = lambda v: [round(x, 4) for x in v]
v2 = lambda at, e, k=S: {"from": r4(at[:2]), "to": r4(add(at, e, k)[:2])}
data = {"A": A, "eps": EPS, "qp": QP, "qm": QM,
        "radial": [{"from": r4(add(QP, d, EPS)), "to": r4(add(QP, d, RLEN))} for d in radial],
        "radialIn": [{"from": r4(add(QM, d, EPS)), "to": r4(add(QM, d, RLEN))} for d in radial],
        "lines": [{"polar": l["polar"], "pts": [r4(p) for p in l["pts"]]} for l in lines],
        "near": v2(near, e_near), "far": v2(far, e_far),
        "ep": v2(PROBE, e_p, S2), "emTail": v2(add(PROBE, e_p, S2), e_m, S2), "em": v2(PROBE, e_m, S2), "sum": v2(PROBE, e_sum, S2),
        "probe": r4(PROBE), "probeLine": [r4(p) for p in probe_pts[::max(1, len(probe_pts) // 90)]] + [r4(probe_pts[-1])],
        "labels": {"plus": "+", "minus": "−", "near": "E", "far": f"E ÷ {round(norm(e_near) / norm(e_far))}",
                   "count": f"{len(lines)} out · {sum(ended)} in", "sum": "sum"},
        "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"data.json written ({len(lines)} field lines)")
