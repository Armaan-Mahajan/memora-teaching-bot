"""moon-phases-2: every position, colour boundary and percentage the reel shows is computed here, checked, and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
World units (plane units): Earth at the origin, y up, the Moon's orbit a circle of radius RO in the y = 0 plane. Sunlight
comes from the left: the direction from anything here toward the Sun is (-1, 0, 0) (the Sun itself is SUN_D away, 389 orbit
radii, as the real Sun is about 389 Earth-Moon distances away). Sizes are not to scale (the reel says so on screen).
The Moon at elongation E (the angle at Earth between the Sun and the Moon; E = 0 is new moon) sits at RO·(-cos E, 0, sin E):
anticlockwise seen from above (from the north, +y), as the real Moon goes round.
"""
import json, math, os, sys

RO, RM, RE = 3.2, 0.62, 0.72                 # orbit radius, Moon radius, Earth radius (world units, not to scale)
SUN_D = 389 * RO                             # the Sun's distance in the same units (ratio from 149.6e6 km / 384,400 km)
TO_SUN = (-1.0, 0.0, 0.0)
LIT, DARK = "#fcd34d", "#28324c"             # sunlit and night side

def add(a, b): return tuple(x + y for x, y in zip(a, b))
def sub(a, b): return tuple(x - y for x, y in zip(a, b))
def mul(a, k): return tuple(x * k for x in a)
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a): return math.sqrt(dot(a, a))
def unit(a): n = norm(a); return mul(a, 1 / n)

def moon_at(E_deg):
    e = math.radians(E_deg); return (-RO * math.cos(e), 0.0, RO * math.sin(e))

def sun_dir_from(p):
    """the true direction from p to the Sun at SUN_D along -x"""
    return unit(sub((-SUN_D, 0.0, 0.0), p))

def lit_fraction_exact(E_deg):
    """visible lit fraction from Earth with the Sun at its finite distance: phase angle i at the Moon, k = (1 + cos i) / 2"""
    m = moon_at(E_deg); to_earth = unit(mul(m, -1)); i = math.acos(max(-1, min(1, dot(sun_dir_from(m), to_earth))))
    return (1 + math.cos(i)) / 2, i

def lit_fraction_numeric(E_deg, n=400):
    """independent check: integrate the projected area of the Moon's face seen from Earth, counting the sunlit points"""
    m = moon_at(E_deg); v = unit(mul(m, -1)); s = sun_dir_from(m)
    a = unit(cross(v, (0, 1, 0))); b = cross(a, v)
    lit = tot = 0.0
    for i in range(n):                          # a grid over the disc seen from Earth; each disc point lifts to the near hemisphere
        for j in range(n):
            x = -1 + (2 * i + 1) / n; y = -1 + (2 * j + 1) / n
            if x * x + y * y >= 1: continue
            z = math.sqrt(1 - x * x - y * y)
            nrm = add(add(mul(a, x), mul(b, y)), mul(v, z))
            tot += 1; lit += dot(nrm, s) > 0
    return lit / tot

def formula(E_deg): return (1 - math.cos(math.radians(E_deg))) / 2

def disc(E_deg, k=48):
    """the Moon's face as Earth sees it (unit disc, x right, y up): the lit region's outline. Limb on the sunward side, then
    the terminator, a half-ellipse of half-width cos i"""
    m = moon_at(E_deg); v = unit(mul(m, -1)); right = unit(cross(mul(v, -1), (0, 1, 0)))   # Earth looks along -v at the Moon
    f, i = lit_fraction_exact(E_deg)
    side = 1 if dot(sun_dir_from(m), right) >= 0 else -1
    c = math.cos(i)
    limb = [[side * math.cos(t), math.sin(t)] for t in (math.pi * (q / k - 0.5) for q in range(k + 1))]
    term = [[-side * c * math.cos(t), math.sin(t)] for t in (math.pi * (0.5 - q / k) for q in range(k + 1))]
    return [[round(x, 4), round(y, 4)] for x, y in limb + term]

def poly_area(p): return abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2

# the Moon as a grid of points round its centre, coloured by which side faces the Sun (the Sun's direction varies by under
# 0.15° across the orbit, so one colouring holds everywhere: checked below)
LAT, LON = 33, 97
grid, cols = [], []
for r in range(LAT):
    th = -math.pi / 2 + math.pi * r / (LAT - 1); row, crow = [], []
    for c in range(LON):
        ph = 2 * math.pi * c / (LON - 1)
        n = (math.cos(th) * math.cos(ph), math.sin(th), math.cos(th) * math.sin(ph))
        row.append([round(RM * n[0], 4), round(RM * n[1], 4), round(RM * n[2], 4)])
        crow.append(LIT if dot(n, TO_SUN) > 0 else DARK)
    grid.append(row); cols.append(crow)

orbit = [[round(RO * math.cos(2 * math.pi * q / 96), 4), 0.0, round(RO * math.sin(2 * math.pi * q / 96), 4)] for q in range(97)]
rays = [[[-7.6, y, z], [-4.35, y, z]] for y, z in ((0.0, -2.4), (0.0, -0.8), (0.0, 0.8), (0.0, 2.4), (0.9, 0.0), (-0.9, 0.0))]
STEP = 5
table = {E: disc(E) for E in range(0, 361, STEP)}
EIGHT = [0, 45, 90, 135, 180, 225, 270, 315]
pct = lambda f: f"{round(100 * f)}%"

data = {
    "RO": RO, "RM": RM, "RE": RE, "grid": grid, "colors": cols, "orbit": orbit, "rays": rays,
    "keys": {"thin": 45, "quarter": 90, "full": 180}, "eight": EIGHT,
    "moonAt": {str(E): [round(v, 4) for v in moon_at(E)] for E in range(0, 361, STEP)},
    "discStep": STEP, "discs": [table[E] for E in range(0, 361, STEP)],
    "labels": {
        "pct": {"thin": "≈ " + pct(formula(45)), "quarter": pct(formula(90)), "full": pct(formula(180))},
        "lit": "lit", "fromEarth": "from Earth", "sun": "sunlight", "earth": "Earth", "scale": "not to scale · orbit tilt not drawn",
        "names": ["new", "crescent", "half", "", "full", "", "half", "crescent"],
    },
}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

lit_area = sum(1 for row in cols for c in row[:-1] if c == LIT)   # grid points, near-equal longitude spacing; area check below
# area of the lit part of a sphere under parallel light, by integration over the grid (cos-latitude weights)
w_lit = w_all = 0.0
for r in range(LAT * 4):
    th = -math.pi / 2 + math.pi * (r + 0.5) / (LAT * 4)
    for c in range(LON * 4):
        ph = 2 * math.pi * (c + 0.5) / (LON * 4)
        n = (math.cos(th) * math.cos(ph), math.sin(th), math.cos(th) * math.sin(ph)); w = math.cos(th)
        w_all += w; w_lit += w * (dot(n, TO_SUN) > 0)
claim("sunlight lights exactly half of a ball (line 'ball'): lit area / whole area = 0.5", abs(w_lit / w_all - 0.5) < 1e-3)
claim("the lit half keeps facing the Sun all round the orbit (line 'orbit'): the true Sun direction is within 0.15° of the drawn one",
      all(math.degrees(math.acos(dot(sun_dir_from(moon_at(E)), TO_SUN))) < 0.15 for E in range(0, 360, 1)))
for key, E, f_said, tol in (("thin", 45, 0.15, 0.006), ("quarter", 90, 0.5, 0.003), ("full", 180, 1.0, 0.001)):
    fe, _ = lit_fraction_exact(E); fn = lit_fraction_numeric(E)
    claim(f"line '{key}': at E = {E}°, the lit share of the face Earth sees is {formula(E):.3f} by (1 − cos E)/2; "
          f"{fe:.4f} with the Sun at its real distance; {fn:.4f} by integrating the face", abs(fe - formula(E)) < 0.003 and abs(fn - formula(E)) < 0.01)
    claim(f"line '{key}': what the voice says ({f_said:.0%}) matches to within {tol:.1%}", abs(formula(E) - f_said) <= tol)
    claim(f"line '{key}': the drawn face's lit area matches (1 − cos E)/2", abs(poly_area(table[E]) / math.pi - formula(E)) < 0.01)
claim("an eighth, a quarter and half of the way round are 45°, 90° and 180°", (45, 90, 180) == (360 // 8, 360 // 4, 360 // 2))
claim("line 'thin': at an eighth of the way round we mostly see the dark half (lit share under a half)", formula(45) < 0.5)
claim("line 'full': halfway round, the lit half faces Earth (Sun, Earth, Moon in a line; Moon's sunward normal points at Earth)",
      abs(dot(unit(mul(moon_at(180), -1)), TO_SUN) - 1) < 1e-9 and moon_at(180)[0] > 0)
claim("payoff: every one of the eight Moons is half lit, while the share Earth sees runs from 0 to 1",
      abs(w_lit / w_all - 0.5) < 1e-3 and formula(0) == 0 and abs(formula(180) - 1) < 1e-12
      and all(formula(EIGHT[q]) <= formula(EIGHT[q + 1]) for q in range(4)))
claim("the percentage labels are the formula's values", data["labels"]["pct"] == {"thin": "≈ 15%", "quarter": "50%", "full": "100%"})
claim("the drawn face table covers every 5° of the orbit", len(data["discs"]) == 73)
claim("the orbit runs anticlockwise seen from the north (+y): angular momentum points up", cross(moon_at(0), moon_at(10))[1] > 0)
claim("a waxing crescent (E = 45°) seen from Earth, north up, is lit on its right (west) side", all(x >= -1e-9 for x, y in table[45][:49]))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data["claims"] = claims
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
