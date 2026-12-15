"""seasons-tilt-2: Earth's orbit, its tilted axis, the noon Sun over London, the spread of sunlight and the length of the
day, computed and checked, written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)

Orbit: a Kepler ellipse with a = 149.598 million km, e = 0.0167 (J2000 values), Earth's ecliptic longitude of perihelion
102.94°; Earth's heliocentric longitude λ = true anomaly + 102.94°. The June solstice is λ = 270° (the Sun seen at 90°),
the December solstice λ = 90°. The axis is tilted ε = 23.44° from the orbit's normal, leaning toward the Sun's direction
at the June solstice (ecliptic longitude 90°), and keeps that direction all year.
London: latitude 51.5° N. Noon Sun height = the largest angle of the Sun above London's horizon over a day, found on a
sphere (an independent check of 90° − φ + δ). Day length = the share of London's circle of latitude in sunlight, times
24 h, counting from when the Sun's top edge rises (altitude −0.833°: its radius plus the air bending its light), checked
against the sunrise equation cos H = (sin h0 − sin φ sin δ) / (cos φ cos δ).
World units (kit/cam3d.ts): y up; the orbit lies in the x-z plane, 1 AU = 3 units (positions), Earth drawn much larger.
"""
import json, math, os, sys
import numpy as np

A_KM, E = 149.598e6, 0.0167
PERI = math.radians(102.94)
EPS = math.radians(23.44)
LAT = math.radians(51.5)
H0 = -0.833                                 # sunrise/sunset: the Sun's top edge on the horizon, with the air bending its light (standard)
AU = 3.0                                    # world units per AU in the orbit view

def r_of(nu): return A_KM * (1 - E * E) / (1 + E * math.cos(nu))
def ecl(lam, r):                            # ecliptic (x_e, y_e) → world (x, z): x = x_e, z = -y_e, y = 0
    return np.array([r * math.cos(lam), 0.0, -r * math.sin(lam)])
POLE = np.array([0.0, math.cos(EPS), 0.0]) + math.sin(EPS) * np.array([math.cos(math.pi / 2), 0, -math.sin(math.pi / 2)])
POLE = POLE / np.linalg.norm(POLE)          # tilted toward ecliptic longitude 90°

def earth_at(lam):
    nu = lam - PERI; r = r_of(nu); return ecl(lam, r / A_KM * AU), r

PLACES = {"jan": PERI, "jul": PERI + math.pi, "jun": math.radians(270), "dec": math.radians(90),
          "mar": math.radians(180), "sep": math.radians(0)}
pos = {k: earth_at(l) for k, l in PLACES.items()}


def frame(pole):
    """an orthonormal frame with +y = pole"""
    y = pole / np.linalg.norm(pole); x = np.cross(y, [0, 0, 1.0])
    if np.linalg.norm(x) < 1e-9: x = np.cross(y, [1.0, 0, 0])
    x = x / np.linalg.norm(x); z = np.cross(x, y); return x, y, z


def sun_stats(pole, sun_dir, lat=LAT, n=7200):
    """noon Sun height (deg) and day length (h) at latitude `lat`, for a sphere with axis `pole` and Sun direction sun_dir"""
    x, y, z = frame(pole)
    alts = []
    for i in range(n):
        lon = 2 * math.pi * i / n
        nrm = math.cos(lat) * (math.cos(lon) * x + math.sin(lon) * z) + math.sin(lat) * y
        alts.append(math.degrees(math.asin(float(np.clip(nrm @ sun_dir, -1, 1)))))
    return max(alts), 24 * sum(a > H0 for a in alts) / n


def sphere(center, R, pole, sun_dir, nlat=19, nlon=37):
    """grid of points on a sphere (rows: south pole → north pole) and day/night colours by the Sun's direction"""
    x, y, z = frame(pole); grid, cols = [], []
    for i in range(nlat):
        la = -math.pi / 2 + math.pi * i / (nlat - 1); row, crow = [], []
        for j in range(nlon):
            lo = 2 * math.pi * j / (nlon - 1)
            n = math.cos(la) * (math.cos(lo) * x + math.sin(lo) * z) + math.sin(la) * y
            row.append([round(float(v), 4) for v in center + R * n])
            d = float(n @ sun_dir)
            crow.append("#60a5fa" if d > 0.05 else "#3b6fd0" if d > -0.05 else "#16213f")
        grid.append(row); cols.append(crow)
    return grid, cols


# ---- the orbit view
SUN = np.zeros(3)
orbit = [ecl(l, r_of(l - PERI) / A_KM * AU).round(4).tolist() for l in np.linspace(0, 2 * math.pi, 181)]
earths = {}
for k, (p, r) in pos.items():
    sd = (SUN - p) / np.linalg.norm(SUN - p)
    g, c = sphere(p, 0.46, POLE, sd, 13, 25)
    earths[k] = {"at": p.round(4).tolist(), "km": r, "grid": g, "colors": c,
                 "axis": [(p - 0.82 * POLE).round(4).tolist(), (p + 0.82 * POLE).round(4).tolist()]}

# ---- the side view (lines 'tilt' to 'dec'): Earth at the origin, radius RS, Sun far to the left (-x); the axis turns
# from leaning toward the Sun (June) to leaning away (December) in the x-y plane
RS = 2.0
SUNDIR = np.array([-1.0, 0, 0])
TH = np.linspace(EPS, -EPS, 9)               # axis angle from +y, positive = top leaning toward -x (toward the Sun)
side = []
for th in TH:
    pole = np.array([-math.sin(th), math.cos(th), 0.0])
    g, c = sphere(np.zeros(3), RS, pole, SUNDIR)
    eq = np.array([-math.cos(th), -math.sin(th), 0.0])       # the equator's direction on the Sun-facing meridian
    nrm = math.cos(LAT) * eq + math.sin(LAT) * pole            # London at noon (on the meridian facing the Sun)
    side.append({"grid": g, "colors": c, "pole": pole.round(5).tolist(), "london": (RS * nrm).round(4).tolist(),
                 "normal": nrm.round(5).tolist(), "alt": math.degrees(math.asin(float(nrm @ SUNDIR)))})

jun, dec = side[0], side[-1]
alt_jun, day_jun = sun_stats(np.array(jun["pole"]), SUNDIR)
alt_dec, day_dec = sun_stats(np.array(dec["pole"]), SUNDIR)
# the Sun's direction from Earth is -x (SUNDIR); a point faces the Sun when its normal · (-x) > 0

def formula_alt(decl): return 90 - math.degrees(LAT) + decl
def formula_day(decl):
    d = math.radians(decl); h0 = math.radians(H0)
    H = math.acos((math.sin(h0) - math.sin(LAT) * math.sin(d)) / (math.cos(LAT) * math.cos(d))); return 2 * math.degrees(H) / 15
spread = math.sin(math.radians(alt_jun)) / math.sin(math.radians(alt_dec))

# the beam on flat ground (line 'spread'): a beam of width W meets the ground at the noon height; the lit patch is W / sin
W = 1.0
def beam(alt_deg, x0):
    a = math.radians(alt_deg); L = W / math.sin(a); d = np.array([math.cos(a), -math.sin(a)])   # travelling down-right
    p0, p1 = np.array([x0, 0.0]), np.array([x0 + L, 0.0]); back = 3.6
    return {"patch": [round(x0, 4), round(x0 + L, 4)], "poly": [p0.round(4).tolist(), p1.round(4).tolist(),
            (p1 - back * d).round(4).tolist(), (p0 - back * d).round(4).tolist()], "len": L}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e: abs(a - b) < e
jan_km, jul_km = pos["jan"][1], pos["jul"][1]
claim("January (perihelion) is the closest point: about 147 million km (line 'dist')", close(jan_km / 1e6, 147.1, 0.1) and jan_km == min(r_of(n) for n in np.linspace(0, 2 * math.pi, 3601)))
claim("July (aphelion) is about 152 million km (line 'dist')", close(jul_km / 1e6, 152.1, 0.1))
claim("perihelion falls 12-13 days after the December solstice (~3 Jan): 12.9° of longitude past λ = 90°",
      close(math.degrees(PERI - PLACES["dec"]), 12.94, 1e-6))
claim("the tilt is about twenty-three degrees (line 'tilt')", close(math.degrees(EPS), 23, 0.5))
axes = [np.array(e["axis"][1]) - np.array(e["axis"][0]) for e in earths.values()]
claim("the axis drawn at every place on the orbit points the same way (line 'same')",
      all(np.linalg.norm(np.cross(axes[0], v)) < 1e-3 and axes[0] @ v > 0 for v in axes))
# June: the north leans toward the Sun; December: away
sd_jun = -pos["jun"][0] / np.linalg.norm(pos["jun"][0]); sd_dec = -pos["dec"][0] / np.linalg.norm(pos["dec"][0])
claim("in June the north pole leans toward the Sun (line 'june')", POLE @ sd_jun > 0 and close(math.degrees(math.asin(POLE @ sd_jun)), 23.44, 1e-6))
claim("in December it leans away (line 'dec')", POLE @ sd_dec < 0 and close(math.degrees(math.asin(-(POLE @ sd_dec))), 23.44, 1e-6))
claim("the side view's June axis leans toward the Sun by 23.44°, December's away", close(math.degrees(TH[0]), 23.44, 1e-9) and close(math.degrees(TH[-1]), -23.44, 1e-9))
# noon Sun height: found on the sphere, checked against 90 − φ ± ε
claim(f"London's June noon Sun: {alt_jun:.2f}°, about sixty-two degrees (line 'high')", close(alt_jun, 62, 0.5) and close(alt_jun, formula_alt(23.44), 0.05))
claim(f"London's December noon Sun: {alt_dec:.2f}°, about fifteen degrees (line 'dec')", close(alt_dec, 15, 0.5) and close(alt_dec, formula_alt(-23.44), 0.05))
claim("the noon point drawn in the side view has the same Sun height (June, December)",
      close(math.degrees(math.asin(float(np.array(jun['normal']) @ SUNDIR))), alt_jun, 0.05)
      and close(math.degrees(math.asin(float(np.array(dec['normal']) @ SUNDIR))), alt_dec, 0.05))
claim(f"a low Sun spreads the same beam over {spread:.2f}× the ground: over three times (line 'spread')", spread > 3)
bj, bd = beam(alt_jun, 1.6), beam(alt_dec, -3.0)
claim("the drawn patches match the spread: patch length = beam width / sin(height)", close(bd["len"] / bj["len"], spread, 1e-9))
claim(f"June daylight in London {day_jun:.2f} h: over sixteen hours (line 'days')", day_jun > 16 and close(day_jun, formula_day(23.44), 0.02))
claim(f"December daylight {day_dec:.2f} h: under eight hours (line 'days')", day_dec < 8 and close(day_dec, formula_day(-23.44), 0.02))
claim("the days match published London solstice times (16 h 38 min, 7 h 49 min) within 6 minutes", close(day_jun, 16 + 38 / 60, 0.1) and close(day_dec, 7 + 49 / 60, 0.1))
claim("July is only about three percent further than January (line 'ask')", close((jul_km - jan_km) / jul_km * 100, 3, 0.5))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)

data = {
    "orbit": orbit, "earths": earths, "side": [{k: v for k, v in s.items() if k != "alt"} for s in side], "RS": RS,
    "beams": {"jun": bj, "dec": bd},
    "tiltDeg": round(math.degrees(EPS), 1),
    "labels": {
        "jan": f"{jan_km / 1e6:.0f} million km", "jul": f"{jul_km / 1e6:.0f} million km", "janName": "January", "julName": "July",
        "closest": "closest", "tilt": f"{math.degrees(EPS):.1f}°", "altJun": f"{alt_jun:.0f}°", "altDec": f"{alt_dec:.0f}°",
        "london": "London", "spread": f"× {spread:.1f}", "one": "× 1",
        "dayJun": f"{day_jun:.1f} h", "dayDec": f"{day_dec:.1f} h", "junName": "June", "decName": "December",
        "dayFrac": [round(day_jun / 24, 4), round(day_dec / 24, 4)],
    },
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
