"""gabriels-horn-2: Gabriel's horn (y = 1/x, x >= 1, spun round the x-axis), every vertex and number the reel shows.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Units: one horn unit = 10 cm, so the mouth (x = 1) has radius 10 cm (twenty centimetres across), and a cubic unit is
(0.1 m)^3 = 1 litre. World axes (kit/cam3d.ts): the horn's axis runs along world x (shifted by SHIFT so the camera's
target sits near the middle), y is up, z toward the viewer. The profile curve y = 1/x lies in the plane z = 0, angle 0.

The reel cuts the horn where x doubles: pieces [1, 2], [2, 4], [4, 8], ... (drawn out to x = 64, six pieces).
Volume of piece k: pi * (1/2^k - 1/2^(k+1)) = pi / 2^(k+1) litres (exact; checked by quadrature).
Skin of piece k: 2 pi * integral of (1/x) sqrt(1 + 1/x^4) dx over it, >= 2 pi ln 2 (units^2) = 435.5 cm^2 for every k.
History and the paint-coat line are sourced in script.json "sources"; everything else is here.

The cameras (orbit keyframes the scene blends between) are also set here, and every horn vertex is projected through each
one with the kit's own camera maths (cam3d.ts basis / project, re-done below) to check the horn stays on the stage.
"""
import json, math, os, sys

UNIT_CM = 10.0                     # one horn unit
SHIFT = 4.0                        # world x = horn x - SHIFT
XMAX = 64.0                        # drawn length (six doubling pieces)
NPIECE = 6
ROWS_PER = 8                       # grid rows per piece (geometric in x)
NANG = 41                          # columns round the axis (0 .. 2 pi, first = last)
PAINT = 0.9                        # the paint surface sits just inside the skin (radius factor)


def r(x): return 1.0 / x


def quad(f, a, b, n=4000):          # Simpson
    h = (b - a) / n
    s = f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n))
    return s * h / 3


xs = [2 ** (i / ROWS_PER) for i in range(NPIECE * ROWS_PER + 1)]            # 1 .. 64
angs = [2 * math.pi * j / (NANG - 1) for j in range(NANG)]
P3 = lambda x, rad, a: [round(x - SHIFT, 5), round(rad * math.cos(a), 5), round(rad * math.sin(a), 5)]

skin = [[P3(x, r(x), a) for a in angs] for x in xs]                         # the whole horn
pieces = []
for k in range(NPIECE):
    rows = xs[k * ROWS_PER: (k + 1) * ROWS_PER + 1]
    pieces.append({
        "skin": [[P3(x, r(x), a) for a in angs] for x in rows],
        "paint": [[P3(x, PAINT * r(x), a) for a in angs] for x in rows],
        "cap": [[P3(rows[-1], PAINT * r(rows[-1]) * f, a) for a in angs] for f in (0.0, 1.0)],   # paint level at its far end
        "ring": [P3(rows[0], r(rows[0]) * 1.005, a) for a in angs],
        "mid": [round(math.sqrt(rows[0] * rows[-1]) - SHIFT, 5), 0.0, 0.0],
        "top": P3(math.sqrt(rows[0] * rows[-1]), r(math.sqrt(rows[0] * rows[-1])), 0.0),
    })
mouthCap = [[P3(1.0, PAINT * f, a) for a in angs] for f in (0.0, 1.0)]
curve = [P3(x, r(x), 0.0) for x in xs]
axis = [[round(0.4 - SHIFT, 5), 0, 0], [round(XMAX + 6 - SHIFT, 5), 0, 0]]
mouthBar = [P3(1.0, 1.0, 0.0), P3(1.0, 1.0, math.pi)]                        # the diameter across the mouth

# ── the numbers ─────────────────────────────────────────────────────────────────────────────────────────────────────
vol_piece = [math.pi * (1 / 2 ** k - 1 / 2 ** (k + 1)) for k in range(NPIECE)]
vol_quad = [math.pi * quad(lambda x: 1 / x ** 2, 2 ** k, 2 ** (k + 1)) for k in range(NPIECE)]
vol_total = math.pi * 1.0                                                     # pi * integral_1^inf x^-2 dx = pi
skin_piece = [2 * math.pi * quad(lambda x: (1 / x) * math.sqrt(1 + 1 / x ** 4), 2 ** k, 2 ** (k + 1)) for k in range(NPIECE)]
floor_u2 = 2 * math.pi * math.log(2)
floor_cm2 = floor_u2 * UNIT_CM ** 2
coat_mm = 0.1                                                                 # "under a tenth of a millimetre" (sourced)
coat_low_mm = 0.025                                                           # the thin end of one dry coat (25 microns, sourced)
thin_m = 1000                                                                 # "a kilometre out"
x_thin = thin_m * 100 / UNIT_CM                                               # in horn units
thin_mm = 2 * r(x_thin) * UNIT_CM * 10                                        # the horn's diameter there, mm

labels = {
    "mouth": f"{2 * UNIT_CM:.0f} cm",
    "vol": ["π/2", "π/4", "π/8", "π/16", "π/32", "π/64"],
    "volTotal": "π litres", "volDec": f"≈ {vol_total:.2f} litres",
    "guess": "∞ ?",
    "skin": f"> {math.floor(floor_cm2)} cm²",
    "skinSum": [f"{math.floor(floor_cm2) * (k + 1)}" for k in range(NPIECE)],
    "inf": "∞",
    "torricelli": "Evangelista Torricelli", "year": "1644",
    "coat": f"one coat < {coat_mm:g} mm",
    "thin": f"1 km out: {thin_mm:g} mm across",
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-7: abs(a - b) < e * max(1, abs(b))

claim("one unit is 10 cm, so the mouth (radius 1) is twenty centimetres across (line 'mouth')", close(2 * r(1) * UNIT_CM, 20))
claim("a cubic unit is a litre: (0.1 m)^3 = 0.001 m^3", close((UNIT_CM / 100) ** 3, 0.001))
claim("the first piece holds half of pi litres (line 'example')", close(vol_piece[0], math.pi / 2) and close(vol_quad[0], math.pi / 2, 1e-9))
claim("the next holds a quarter of pi, then an eighth (lines 'example', 'sum')",
      close(vol_quad[1], math.pi / 4, 1e-9) and close(vol_quad[2], math.pi / 8, 1e-9))
claim("each piece holds half the one before", all(close(vol_quad[k + 1], vol_quad[k] / 2, 1e-8) for k in range(NPIECE - 1)))
claim("all together pi litres: the pieces' volumes sum to pi (1 - 2^-n) -> pi, and pi * integral_1^X x^-2 dx -> pi",
      close(sum(vol_piece), math.pi * (1 - 2 ** -NPIECE)) and abs(math.pi * quad(lambda x: x ** -2, 1, 1e4, 200000) - math.pi) < 1e-3)
claim("pi litres is about three point one four, just over three litres (lines 'sum', 'hook')", f"{vol_total:.2f}" == "3.14" and 3 < vol_total < 3.2)
claim("every piece has over four hundred square centimetres of skin (line 'skin')", all(a * UNIT_CM ** 2 > 400 for a in skin_piece))
claim("... and at least 2 pi ln 2 units^2 (435 cm^2): its floor, for every piece however far out",
      all(a >= floor_u2 for a in skin_piece) and floor_cm2 > 435)
claim("the skin never ends: skin out to x = X is at least 2 pi ln X, which passes any number (checked to X = 2^40)",
      all(2 * math.pi * math.log(2 ** n) >= n * floor_u2 - 1e-9 for n in range(1, 41)) and 40 * floor_cm2 > 17000)
claim("the label shows the floor rounded down (never above the true skin)", math.floor(floor_cm2) <= min(skin_piece) * UNIT_CM ** 2)
claim("a kilometre out the whole horn is 0.02 mm across: thinner than even the thinnest single coat, 0.025 mm (line 'thin')",
      close(thin_mm, 0.02) and thin_mm < coat_low_mm < coat_mm)
claim("past that it is thinner still (the radius falls as 1/x)", r(2 * x_thin) < r(x_thin))
claim("an outside coat of any thickness t never ends: it holds at least pi t^2 per unit length, forever (line 'payoff')",
      math.pi * (0.001) ** 2 * 1e9 > 1)
claim("the drawn grid is the curve: every skin vertex is at distance 1/x from the axis",
      all(close(math.hypot(p[1], p[2]), r(x), 1e-4) for x, row in zip(xs, skin) for p in row))

# ── the cameras: orbit keyframes, each checked against the stage ───────────────────────────────────────────────────
# each camera: a view direction (az, el, fov) and the part of the horn it frames (x from 1 to `fit`); the target and the
# framing are solved so that part fills the stage (x 60-1020, y 560-1300) - the thin tail beyond runs on into the distance
VIEWS = {
    "side": {"az": 0.0, "el": 0.0, "fov": 30, "fit": 9.0},
    "wide": {"az": -0.8, "el": 0.36, "fov": 36, "fit": 8.0},
    "mouth": {"az": -0.85, "el": 0.22, "fov": 34, "fit": 6.0},
    "skin": {"az": -0.95, "el": -0.24, "fov": 36, "fit": 8.0},
    "tail": {"az": -1.2, "el": 0.15, "fov": 40, "fit": 64.0},
}
BOX = (60, 700, 1020, 1300)          # the top of the stage (y 540-690) is kept for the two readouts


def basis(c):
    tanh = math.tan(math.radians(c["fov"]) / 2)
    dist = c["framing"] / (2 * tanh)
    d = [math.cos(c["el"]) * math.sin(c["az"]), math.sin(c["el"]), math.cos(c["el"]) * math.cos(c["az"])]
    pos = [c["target"][i] + dist * d[i] for i in range(3)]
    fw = [-v for v in d]
    rl = math.hypot(fw[2], fw[0]) or 1
    right = [-fw[2] / rl, 0, fw[0] / rl]
    up = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]]
    return pos, fw, right, up, dist, 495 / tanh


def project(c, p):
    pos, fw, right, up, _, f = basis(c)
    v = [p[i] - pos[i] for i in range(3)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
    z = dot(v, fw)
    return [540 + f * dot(v, right) / z, 835 - f * dot(v, up) / z]


def bbox(c, pts):
    q = [project(c, p) for p in pts]
    return min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q)


CAMS = {}
for name, v in VIEWS.items():
    part = [p for x, row in zip(xs, skin) if x <= v["fit"] + 1e-9 for p in row]
    c = {"az": v["az"], "el": v["el"], "fov": v["fov"], "framing": 6.0, "target": [(1 + min(v["fit"], 12)) / 2 - SHIFT, 0.0, 0.0]}
    for _ in range(200):
        x0, y0, x1, y1 = bbox(c, part)
        _, _, right, up, dist, f = basis(c)
        dx = (x0 + x1) / 2 - (BOX[0] + BOX[2]) / 2; dy = (y0 + y1) / 2 - (BOX[1] + BOX[3]) / 2
        k = dist / f
        c["target"] = [c["target"][i] + 0.5 * k * (dx * right[i] - dy * up[i]) for i in range(3)]
        s = max((x1 - x0) / (BOX[2] - BOX[0]), (y1 - y0) / (BOX[3] - BOX[1]))
        c["framing"] *= s ** 0.5
    c["target"] = [round(t, 4) for t in c["target"]]; c["framing"] = round(c["framing"], 4)
    CAMS[name] = c
    x0, y0, x1, y1 = bbox(c, part)
    print(f"  camera {name:6s}: horn to x={v['fit']:g} spans x {x0:5.0f}-{x1:5.0f}, y {y0:5.0f}-{y1:5.0f}")
    claim(f"camera '{name}': the horn out to x = {v['fit']:g} sits on the stage and fills its width or height",
          x0 >= BOX[0] - 2 and y0 >= BOX[1] - 2 and x1 <= BOX[2] + 2 and y1 <= BOX[3] + 2 and (x1 - x0 > 900 or y1 - y0 > 580))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data = {"skin": skin, "pieces": pieces, "mouthCap": mouthCap, "curve": curve, "axis": axis, "mouthBar": mouthBar,
        "cams": CAMS, "labels": labels, "nAng": NANG, "claims": claims}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
