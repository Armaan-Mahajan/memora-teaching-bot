"""shell-theorem-2: a hollow shell pulls a ball outside exactly like a point mass at its centre, and not at all inside.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Units: G = 1, the shell's mass M = 1, world units (kit/cam3d.ts, y up). Shell of radius A centred at the origin.
The pull on a unit mass at p is the sum over every patch of the shell: g(p) = Σ σ dA (x − p) / |x − p|³, computed
numerically on a fine (θ, φ) midpoint grid (NT × NP patches). Checked against the closed form: −M/r² toward the centre
outside, 0 inside (Newton's shell theorem), and the inside case also by Newton's cone argument: a double cone through
the ball cuts two caps whose pulls cancel exactly.
"""
import json, math, os, sys
import numpy as np

A = 1.5                     # shell radius
M = 1.0
OUT = 2.0                   # the ball outside: (OUT, 0, 0); pull 1/OUT² = 0.25
IN = 0.6                    # the ball inside: (IN, 0, 0)
NT, NP = 900, 1800          # integration patches
NDOT = 64                   # patches drawn as dots (32 pairs, each closed under the 180° turn about the x axis)
SQUASH = [1.0, 0.8, 0.6, 0.42, 0.28, 0.17, 0.09]   # shell radius as a fraction of A, as it's squashed to a point
CONE = math.radians(13)     # half-angle of the double cone
AXIS = np.array([math.cos(math.radians(35)), math.sin(math.radians(35)), 0.0])

th = (np.arange(NT) + 0.5) * math.pi / NT; ph = (np.arange(NP) + 0.5) * 2 * math.pi / NP
TH, PH = np.meshgrid(th, ph, indexing="ij")
X = np.stack([A * np.sin(TH) * np.cos(PH), A * np.cos(TH), A * np.sin(TH) * np.sin(PH)], axis=-1)   # y is the pole
dA = (A * A) * np.sin(TH) * (math.pi / NT) * (2 * math.pi / NP)
sigma = M / (4 * math.pi * A * A)
print(f"patch area sum / 4πA² = {dA.sum() / (4 * math.pi * A * A):.8f}")

def pull(p, mask=None):
    d = X - np.array(p); r3 = np.linalg.norm(d, axis=-1) ** 3; w = sigma * dA / r3
    if mask is not None: w = w * mask
    return (d * w[..., None]).sum(axis=(0, 1))

g_out = pull([OUT, 0, 0]); g_in = pull([IN, 0, 0])
inside_pts = [[0.0, 0.0, 0.0], [IN, 0, 0], [0.3, -0.9, 0.4], [-1.2, 0.2, 0.3]]
worst_in = max(np.linalg.norm(pull(p)) for p in inside_pts)
outside_pts = [[OUT, 0, 0], [0, 2.6, 0], [1.9, 1.1, -0.8]]
worst_out = max(abs(np.linalg.norm(pull(p)) * np.dot(p, p) - M) for p in outside_pts)
point_pull = M / OUT ** 2

# Newton's cone: patches whose direction from the inside ball is within CONE of +AXIS (near cap) or −AXIS (far cap)
ball_in = np.array([IN, 0.0, 0.0])
D = X - ball_in; Dn = D / np.linalg.norm(D, axis=-1)[..., None]
c = Dn @ AXIS
near_mask, far_mask = (c > math.cos(CONE)).astype(float), (c < -math.cos(CONE)).astype(float)
g_near, g_far = pull(ball_in, near_mask), pull(ball_in, far_mask)
area_near, area_far = (dA * near_mask).sum(), (dA * far_mask).sum()
def chord(u):     # distance from the inside ball to the shell along unit u
    b = np.dot(ball_in, u); return -b + math.sqrt(b * b - (np.dot(ball_in, ball_in) - A * A))
d_near, d_far = chord(AXIS), chord(-AXIS)

# a round planet: nested shells of different density, total mass 1; outside it pulls like a point
radii = np.linspace(0.05, A, 30); dens = 3.0 - 2.0 * radii / A
masses = dens * radii ** 2; masses = masses / masses.sum()
def shell_pull(p, a, m):
    th2 = (np.arange(240) + 0.5) * math.pi / 240; ph2 = (np.arange(480) + 0.5) * 2 * math.pi / 480
    T2, P2 = np.meshgrid(th2, ph2, indexing="ij")
    Y = np.stack([a * np.sin(T2) * np.cos(P2), a * np.cos(T2), a * np.sin(T2) * np.sin(P2)], axis=-1)
    w = (m / (4 * math.pi * a * a)) * a * a * np.sin(T2) * (math.pi / 240) * (2 * math.pi / 480)
    d = Y - np.array(p); return (d * (w / np.linalg.norm(d, axis=-1) ** 3)[..., None]).sum(axis=(0, 1))
g_planet = sum(shell_pull([OUT, 0, 0], a, m) for a, m in zip(radii, masses))

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
claim(f"outside: the shell's {NT * NP:,} patches pull the ball with {np.linalg.norm(g_out):.4f} toward the centre", abs(np.linalg.norm(g_out) - 0.25) < 1e-4 and g_out[0] < 0 and abs(g_out[1]) < 1e-8 and abs(g_out[2]) < 1e-8)
claim(f"squashed to a point at the centre: GM/r² = {point_pull:.4f}, the same to 4 decimals", round(np.linalg.norm(g_out), 4) == round(point_pull, 4) == 0.25)
claim(f"outside, anywhere: |g| r² = M within {worst_out:.1e} (closed form GM/r²)", worst_out < 1e-4)
# dots for the picture: pairs (x, y, z) and (x, −y, −z), the 180° turn about the line from the centre to the ball
dots = []
for i in range(NDOT // 2):
    yv = 1 - 2 * (i + 0.5) / (NDOT // 2); rr = math.sqrt(1 - yv * yv); a = i * math.pi * (3 - math.sqrt(5))
    p = [A * rr * math.cos(a), A * yv, A * rr * math.sin(a)]; dots += [p, [p[0], -p[1], -p[2]]]
def g1(x, p): d = np.array(x) - np.array(p); return d / np.linalg.norm(d) ** 3
pairs_ok = all(abs((g1(dots[2 * i], [OUT, 0, 0]) + g1(dots[2 * i + 1], [OUT, 0, 0]))[1]) < 1e-12 and
               abs((g1(dots[2 * i], [OUT, 0, 0]) + g1(dots[2 * i + 1], [OUT, 0, 0]))[2]) < 1e-12 for i in range(NDOT // 2))
claim("sideways pulls come in pairs that cancel: each patch's twin (turned half round the axis) cancels its sideways part", pairs_ok)
claim(f"inside: the pull is zero at every inside point tried (largest {worst_in:.1e})", worst_in < 1e-5)
claim(f"the cone: the far cap is bigger ({area_far / area_near:.2f}× the area) and farther ({d_far / d_near:.2f}× the distance)",
      area_far > area_near and d_far > d_near and abs(area_far / area_near - (d_far / d_near) ** 2) < 0.06 * (d_far / d_near) ** 2)
claim(f"... and the two caps' pulls cancel: {np.linalg.norm(g_near):.5f} and {np.linalg.norm(g_far):.5f}, opposite",
      abs(np.linalg.norm(g_near) - np.linalg.norm(g_far)) < 2e-3 * np.linalg.norm(g_near) and np.dot(g_near, g_far) < 0)
claim(f"a round planet (30 shells, denser inside) pulls the outside ball with {np.linalg.norm(g_planet):.4f} = GM/r² toward the centre",
      abs(np.linalg.norm(g_planet) - 0.25) < 2e-4)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)

r4 = lambda v: [round(float(x), 4) for x in v]
def sphere(a, nt=33, np_=49):
    return [[r4([a * math.sin(math.pi * i / (nt - 1)) * math.cos(2 * math.pi * j / (np_ - 1)), a * math.cos(math.pi * i / (nt - 1)),
                 a * math.sin(math.pi * i / (nt - 1)) * math.sin(2 * math.pi * j / (np_ - 1))]) for j in range(np_)] for i in range(nt)]
def cap(u, n=8, m=33):
    """the shell cut by the cone round unit u from the inside ball: rows from the axis out to the cone's edge"""
    u = np.array(u); e1 = np.cross(u, [0, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(u, e1)
    rows = []
    for i in range(n):
        a = CONE * i / (n - 1); row = []
        for j in range(m):
            b = 2 * math.pi * j / (m - 1); v = math.cos(a) * u + math.sin(a) * (math.cos(b) * e1 + math.sin(b) * e2)
            row.append(r4((ball_in + chord(v) * v) * 1.01))
        rows.append(row)
    return rows
capN, capF = cap(AXIS), cap(-AXIS)
edges = [[r4(capF[-1][j]), r4(capN[-1][j])] for j in range(0, 32, 4)]
S = 4.0                     # arrow length per unit pull
data = {"A": A, "out": [OUT, 0, 0], "in": [IN, 0, 0], "squash": [sphere(A * k) for k in SQUASH], "dots": [r4(d) for d in dots],
        "pullOut": {"from": [OUT, 0.0], "to": r4([OUT + S * g_out[0], S * g_out[1]])},
        "pullPoint": {"from": [OUT, -0.42], "to": r4([OUT - S * point_pull, -0.42])},
        "capN": capN, "capF": capF, "edges": edges,
        "labels": {"shell": f"shell {np.linalg.norm(g_out):.3f}  (G = M = 1)", "point": f"point {point_pull:.3f}", "inside": f"pull {abs(np.linalg.norm(g_in)):.3f}",
                   "near": "near cap", "far": f"far cap: ≈{d_far / d_near:.0f}× as far, ≈{area_far / area_near:.0f}× the area", "planet": f"planet {np.linalg.norm(g_planet):.3f}"},
        "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
print("data.json written")
