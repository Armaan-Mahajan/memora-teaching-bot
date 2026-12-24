"""escape-velocity-2: three straight-up launches from Earth, simulated, checked, and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Model: no air, only Earth's gravity, a radial throw from the surface. Inputs: GM and the mean radius of the Earth.
The picture is Earth's gravity well: how far out = distance from Earth's centre (in Earth radii), how low = the energy per
kilogram still needed to get out, GM/r. Its slope is the pull. World units: 1 = one Earth radius across, DEPTH = GM/R down.
"""
import json, math, os, sys

GM = 398600.4418        # km³/s²
R = 6371.0              # km, mean radius
DEPTH = 2.0             # world units for GM/R
RMAX = 16.0
V8, V10, V11 = 8.0, 10.0, 11.2          # km/s, as said


def acc(r): return -GM / (r * r)
def step(r, v, h):
    k1r, k1v = v, acc(r)
    k2r, k2v = v + h / 2 * k1v, acc(r + h / 2 * k1r)
    k3r, k3v = v + h / 2 * k2v, acc(r + h / 2 * k2r)
    k4r, k4v = v + h * k3v, acc(r + h * k3r)
    return r + h / 6 * (k1r + 2 * k2r + 2 * k3r + k4r), v + h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v)


def fly(v0, stop, h=0.5):
    """rows (t, r, v) from the surface until stop(r, v)"""
    t, r, v = 0.0, R, v0
    rows = [(t, r, v)]
    while not stop(r, v):
        r, v = step(r, v, h); t += h; rows.append((t, r, v))
    return rows


def crossing(rows, i, target):
    """linear time inside the last step where column i reaches target"""
    a, b = rows[-2], rows[-1]; k = (target - a[i]) / (b[i] - a[i])
    return a[0] + k * (b[0] - a[0])


def resample(rows, T, n):
    """n + 1 rows [r / R, v] at even times 0 … T"""
    out, h = [], rows[1][0]
    for j in range(n + 1):
        t = T * j / n; i = min(int(t / h), len(rows) - 2); k = (t - rows[i][0]) / h
        out.append([(rows[i][1] + k * (rows[i + 1][1] - rows[i][1])) / R, rows[i][2] + k * (rows[i + 1][2] - rows[i][2])])
    return out


def apex_r(v0): return 1 / (1 / R - v0 * v0 / (2 * GM))         # closed form, from energy
def apex_t(v0, n=4000):
    """time to the top by quadrature: r = top − u², which removes the infinite 1/v at the top (midpoint rule)"""
    rm = apex_r(v0); U = math.sqrt(rm - R); s = 0.0
    for i in range(n):
        u = (i + 0.5) * U / n; s += 2 * math.sqrt((rm - u * u) * rm / (2 * GM)) * U / n
    return s


v_esc = math.sqrt(2 * GM / R)
fall = {}
for name, v0 in (("eight", V8), ("ten", V10)):
    rows = fly(v0, lambda r, v: r <= R and v < 0)
    T = crossing(rows, 1, R)
    top = max(rows, key=lambda x: x[1])
    fall[name] = {"rows": rows, "T": T, "top": top[1], "tTop": top[0], "v0": v0}
esc = fly(V11, lambda r, v: r >= RMAX * R, 2.0)
T11 = crossing(esc, 1, RMAX * R)

well = lambda r: -DEPTH / r
NR, NC = 56, 73
radii = [RMAX ** (i / (NR - 1)) for i in range(NR)]
ring = lambda r: [[r * math.cos(2 * math.pi * c / (NC - 1)), well(r), r * math.sin(2 * math.pi * c / (NC - 1))] for c in range(NC)]
energy = lambda r, v: v * v / 2 - GM / r

UP = {"eight": 1, "ten": 4}                                       # heights as said, in Earth radii
ghosts = [2, 4]
g = lambda r: GM / (r * R) ** 2 * 1000                            # N/kg at r Earth radii
PULL_LEN = 5.2                                                    # world length of the pull arrow × r²
arrows = []
for r in ghosts:
    sx, sy = -1.0, -DEPTH / (r * r); n = math.hypot(sx, sy)       # downhill, toward Earth
    l = PULL_LEN / (r * r)
    arrows.append({"from": [r, well(r)], "to": [r + l * sx / n, well(r) + l * sy / n], "label": f"{g(r):.1f}"})

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e: abs(a - b) <= e * abs(b)

for name in ("eight", "ten"):
    f = fall[name]; hr = (f["top"] - R) / R
    claim(f"launched at {f['v0']:g} km/s it tops out {hr:.2f} Earth radii up, 'about {UP[name]}' (line '{name}')", abs(hr - UP[name]) < 0.06 * UP[name])
    claim(f"{name}: the simulated top matches the closed form from energy", close(f["top"], apex_r(f["v0"]), 1e-6))
    claim(f"{name}: the time to the top ({f['tTop']:.0f} s) matches a separate quadrature", close(f["tTop"], apex_t(f["v0"]), 1e-3))
    claim(f"{name}: it falls back to the ground at its launch speed, after twice the climb time",
          close(f["T"], 2 * f["tTop"], 1e-3) and close(-f["rows"][-1][2], f["v0"], 1e-3))
    claim(f"{name}: energy is conserved along the flight", all(close(energy(r, v), energy(R, f["v0"]), 1e-7) for _, r, v in f["rows"]))
claim(f"escape velocity √(2GM/R) = {v_esc:.3f} km/s, 11.2 to three figures (line 'set')", f"{v_esc:.1f}" == "11.2")
claim("at 11.2 km/s the launch energy covers the whole climb: ½v² ≥ GM/R (line 'set')", energy(R, V11) >= 0)
claim("so its speed never reaches zero at any distance: v² = 2(E + GM/r) > 0 (line 'payoff')",
      all(energy(R, V11) + GM / (R * 10 ** k) > 0 for k in range(0, 40)))
claim("it slows at every step of the flight (line the speed readout, 'payoff')", all(b[2] < a[2] for a, b in zip(esc, esc[1:])))
claim("and always moves outward (never comes back)", all(b[1] > a[1] for a, b in zip(esc, esc[1:])))
claim("the pull is never zero and always inward (line 'hook')", all(acc(r) < 0 for _, r, _ in esc))
claim("energy is conserved on the way out", all(abs(energy(r, v) - energy(R, V11)) < 1e-6 * GM / R for _, r, v in esc))
claim("twice as far from the centre (2 → 4 Earth radii), a quarter of the pull (line 'fade')",
      close(g(ghosts[1]), g(ghosts[0]) / 4, 1e-9) and ghosts[1] == 2 * ghosts[0] and close(g(1), 9.82, 2e-3))
claim("any slower than escape velocity falls back: a top exists for every launch below it (line 'payoff': the slowest launch)",
      all(apex_r(v_esc * k) > 0 and math.isfinite(apex_r(v_esc * k)) for k in (0.1, 0.5, 0.9, 0.99, 0.9999)) and energy(R, v_esc) > -1e-9)
steps = 200000
work = sum(GM / (R / x) ** 2 * (R / (x * x)) / steps for x in ((i + 0.5) / steps for i in range(steps)))   # ∫ GM/r² dr, x = R/r
claim(f"climbing from the ground forever takes a finite energy, GM/R = {GM / R:.1f} MJ per kg, summed from the pull itself (line 'cost')",
      close(work, GM / R, 1e-6))
claim("the drawn well's depth is that energy: full depth at the ground, zero infinitely far out", close(well(1), -DEPTH, 1e-12) and abs(well(1e9)) < 1e-8)
claim("the drawn arrows are in proportion to the pull", all(close(math.dist(a["from"], a["to"]) * r * r, PULL_LEN, 1e-9) for a, r in zip(arrows, ghosts)))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)


def rnd(o):
    if isinstance(o, float): return round(o, 5)
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    if isinstance(o, list): return [rnd(v) for v in o]
    return o


data = rnd({
    "depth": DEPTH, "radii": radii, "rings": [ring(r) for r in radii],
    "marks": {k: ring(UP[k] + 1) for k in UP}, "markR": {k: UP[k] + 1 for k in UP},
    "flights": {**{k: {"rows": resample(f["rows"], f["T"], 300), "T": f["T"], "tTop": f["tTop"], "v0": f["v0"], "label": f"{f['v0']:g} km/s"}
                   for k, f in fall.items()},
                "escape": {"rows": resample(esc, T11, 1200), "T": T11, "tTop": T11, "v0": V11, "label": f"{V11:g} km/s"}},
    "arrows": arrows,
    "labels": {"eight": "1 Earth radius up", "ten": "4 Earth radii up", "energy": f"{GM / R:.1f} MJ per kg", "unit": "N/kg", "axes": "across: distance from Earth · up: energy it takes",
               "formula": r"v = \sqrt{\dfrac{2GM}{R}}"},
    "claims": claims})
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as fh:
    json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; flights {fall['eight']['T']:.0f} s, {fall['ten']['T']:.0f} s, escape to {RMAX:g} R in {T11 / 3600:.1f} h; wrote data.json")
