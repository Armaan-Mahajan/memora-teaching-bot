"""solenoid-field: the field of a real coil, summed wire piece by wire piece (Biot–Savart), checked two other ways, and
written to data.json for Reel.tsx.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

The coil: 48 turns of wire wound as one helix, 24 cm long, radius 3 cm, carrying 5 A (so n = 200 turns per metre).
Physics in SI (metres, tesla); the picture in centimetres, the coil's axis tilted by TILT in the screen plane.

Method 1 (what the picture shows): Biot–Savart over the helix, cut into 240 straight pieces per turn.
Method 2 (independent): the same coil as 48 closed rings (field of a ring from the complete elliptic integrals K and E,
computed with the arithmetic–geometric mean), plus, outside, the field of the helix's net current along its length
(a helix carries I one coil-length along its axis; a straight wire of length L at distance ρ gives μ₀I/(4πρ)·L/√((L/2)²+ρ²)).
Method 3 (closed form, on the axis): a current sheet of n turns per metre gives μ₀nI/2 · (cos θ₁ + cos θ₂).
"""
import json, math, os, sys
import numpy as np

MU0 = 4e-7 * math.pi
N, L, R, I = 48, 0.24, 0.03, 5.0
n = N / L                                         # turns per metre
SEG = 240                                         # straight pieces per turn
TILT = 0.42                                       # radians: the coil's axis in the picture, from horizontal
CM = 100.0
XP = L / N / 2                                    # the probe slides out half a pitch from a wire, between two turns
PROBES = {"mid": (XP, 0.0), "wall": (XP, 0.024), "out": (XP, 0.036)}   # (x along the axis, y across it), metres, slice z = 0
SAID = {"mid": "1.22", "wall": "1.22", "out": "0.04"}                   # the voice: "one point two two", "point zero four"

phi = np.linspace(0, 2 * math.pi * N, N * SEG + 1)
helix = np.stack([-L / 2 + L * phi / (2 * math.pi * N), R * np.cos(phi), R * np.sin(phi)], 1)
dl = helix[1:] - helix[:-1]; mid = (helix[1:] + helix[:-1]) / 2

def b_helix(p):
    r = np.asarray(p, float) - mid; d = np.linalg.norm(r, axis=1)[:, None]
    return MU0 * I / (4 * math.pi) * np.sum(np.cross(dl, r) / d ** 3, 0)

def KE(m):
    """complete elliptic integrals K(m), E(m) (parameter m = k²) by the arithmetic–geometric mean"""
    a, b, c2, s, p2 = 1.0, math.sqrt(1 - m), m, 0.5 * m, 0.5
    while abs(a - b) > 1e-15:
        a, b, c = (a + b) / 2, math.sqrt(a * b), (a - b) / 2
        p2 *= 2; s += p2 * c * c
    K = math.pi / (2 * a); return K, K * (1 - s)

def b_ring(xr, x, rho):
    """(axial, radial) field of one ring at axial position xr, at (x, ρ)"""
    zz = x - xr
    if rho < 1e-12: return MU0 * I * R * R / (2 * (R * R + zz * zz) ** 1.5), 0.0
    q = (R + rho) ** 2 + zz * zz; m = 4 * R * rho / q; K, E = KE(m); dd = (R - rho) ** 2 + zz * zz
    bz = MU0 * I / (2 * math.pi * math.sqrt(q)) * (K + (R * R - rho * rho - zz * zz) / dd * E)
    br = MU0 * I / (2 * math.pi * math.sqrt(q)) * zz / rho * (-K + (R * R + rho * rho + zz * zz) / dd * E)
    return bz, br

RINGS = [-L / 2 + (k + 0.5) * L / N for k in range(N)]
def b_rings(x, rho):
    a = r = 0.0
    for xr in RINGS: bz, br = b_ring(xr, x, rho); a += bz; r += br
    return a, r

def b_sheet_axis(x):
    c1 = (L / 2 - x) / math.hypot(L / 2 - x, R); c2 = (L / 2 + x) / math.hypot(L / 2 + x, R)
    return MU0 * n * I / 2 * (c1 + c2)

mT = lambda b: float(np.linalg.norm(b)) * 1e3
claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

pb = {k: b_helix((x, y, 0.0)) for k, (x, y) in PROBES.items()}
val = {k: mT(b) for k, b in pb.items()}
rule = MU0 * n * I * 1e3

# the three ways agree
claim("centre: Biot–Savart over the helix agrees with the current-sheet closed form within 0.5%",
      abs(val["mid"] - b_sheet_axis(XP) * 1e3) / val["mid"] < 0.005)
for k in ("mid", "wall"):
    a, r = b_rings(*PROBES[k])
    claim(f"{k}: helix agrees with 48 separate rings (elliptic integrals) within 0.5%", abs(val[k] - math.hypot(a, r) * 1e3) / val[k] < 0.005)
x, rho = PROBES["out"]; a, r = b_rings(x, rho)
az = MU0 * I / (4 * math.pi * rho) * L / math.hypot(L / 2, rho)
claim("outside: helix agrees with rings + the helix's net current along its length within 10%",
      abs(val["out"] - math.hypot(a, r, az) * 1e3) / val["out"] < 0.10)
claim("no hidden current: inside, the helix field has no swirl around the axis to speak of (< 0.5% of the total)",
      abs(pb["wall"][2]) * 1e3 < 0.005 * val["wall"])

# the script
claim(f"line 'mid': the middle reads {SAID['mid']} millitesla ({val['mid']:.4f})", f"{val['mid']:.2f}" == SAID["mid"])
claim(f"line 'same': near the wire reads {SAID['wall']} too ({val['wall']:.4f}): the same number", f"{val['wall']:.2f}" == SAID["wall"])
claim("line 'guess' is wrong: the middle is not weaker than near the wire by even 1%", val["mid"] > 0.99 * val["wall"])
claim("line 'wall': the probe ends six millimetres from the wire's centre line, inside the coil",
      abs(R - PROBES["wall"][1] - 0.006) < 1e-12)
claim(f"line 'tiny': just outside the wire reads {SAID['out']} millitesla ({val['out']:.4f})", f"{val['out']:.2f}" == SAID["out"])
claim("line 'tiny': outside is under 5% of the inside (the field's nearly gone)", val["out"] < 0.05 * val["mid"])
claim("line 'out': the outside probe is just outside the wire (within 7 mm)", 0 < PROBES["out"][1] - R <= 0.007)

# the arrows: a grid in the slice through the axis, middle half of the coil
AX = [k * 0.02 for k in range(-3, 4)]             # −6 … 6 cm along the axis
AY = [k * 0.01 for k in range(-2, 3)]             # −2 … 2 cm across
grid = [(x, y, b_helix((x, y, 0.0))) for x in AX for y in AY]
ang = max(math.degrees(math.atan2(math.hypot(b[1], b[2]), b[0])) for _, _, b in grid)
mags = [mT(b) for _, _, b in grid]
claim(f"line 'arrows': every arrow in the middle points along the coil, the same way (within {ang:.2f}° < 2°)", ang < 2 and all(b[0] > 0 for _, _, b in grid))
claim(f"line 'arrows': nearly the same length: all within 5% of the middle ({min(mags):.3f}–{max(mags):.3f} mT)",
      all(abs(m - val["mid"]) < 0.05 * val["mid"] for m in mags))
claim(f"line 'rule': the long-coil rule μ₀nI = {rule:.3f} mT; this coil's middle is within 5% of it", abs(val["mid"] - rule) < 0.05 * rule)
claim("line 'rule': the rule is n (turns per metre) times I times μ₀: 200 turns/m × 5 A", abs(n - 200) < 1e-9 and I == 5.0)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)

# the picture: centimetres, the axis tilted by TILT; the slice z = 0 stays the screen plane
ct, st = math.cos(TILT), math.sin(TILT)
def w(x, y, z=0.0): return [round(CM * (x * ct - y * st), 4), round(CM * (x * st + y * ct), 4), round(CM * z, 4)]
ARROW_CM = 2.0                                    # an arrow's length in cm for the middle's field
k_len = ARROW_CM / val["mid"]
def arrow(x, y, b):
    bx, by = b[0] * 1e3 * k_len / CM, b[1] * 1e3 * k_len / CM   # metres
    f, t = w(x - bx / 2, y - by / 2), w(x + bx / 2, y + by / 2)
    return {"from": f[:2], "to": t[:2], "mT": round(mT(b), 4), "r": round(math.hypot(x, y) * CM, 3)}
STEP = 24                                         # picture: 24 samples per turn are plenty for a smooth tube
data = {
    "N": N, "Lcm": round(L * CM, 3), "Rcm": round(R * CM, 3), "I": I, "n": round(n, 6), "tilt": TILT,
    "rule": round(rule, 4), "ruleTxt": f"{rule:.2f}",
    "helix": [w(*p) for p in helix[::SEG // STEP]],
    "probes": {k: {"at": w(x, y), "mT": round(val[k], 4), "txt": f"{val[k]:.2f}", "arrow": arrow(x, y, pb[k])} for k, (x, y) in PROBES.items()},
    "arrows": [arrow(x, y, b) for x, y, b in grid],
    "axis": [w(-L / 2 - 0.02, 0), w(L / 2 + 0.02, 0)],
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print(f"data.json written ({len(data['helix'])} helix points, {len(data['arrows'])} arrows; middle {val['mid']:.4f} mT, "
      f"wall {val['wall']:.4f}, outside {val['out']:.4f}, μ₀nI {rule:.4f})")
