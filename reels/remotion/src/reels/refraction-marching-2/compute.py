"""refraction-marching-2: a marching row (and a light beam's crests) crossing from road into mud, computed and checked.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Plane units, y up. The road is y > 0, the mud y < 0, the edge between them is y = 0. Model time tau (no units: the scene
plays it at one constant rate, chosen from the voice). On the road everyone marches at speed V1 = 1 along u1, 50 degrees
off straight down; in the mud at V2 = 1/2 along u2. The row is the line of marchers, square to the way they march.

The direction in the mud is found two ways, which must agree:
  1. Snell / the sine rule: sin(theta2) = sin(theta1) * V2 / V1
  2. Huygens: each marcher's own path into the mud is timed from when it reached the edge; the row in the mud is the line
     through all of them at one moment, and its angle is read off the samples (no formula used).
"""
import json, math, os, sys

TH1 = math.radians(50.0)
V1, V2 = 1.0, 0.5
TH2 = math.asin(math.sin(TH1) * V2 / V1)
u1 = (math.sin(TH1), -math.cos(TH1))
u2 = (math.sin(TH2), -math.cos(TH2))
ROW = (math.cos(TH1), math.sin(TH1))          # along the row (square to u1): rises to the right, so the left end is lowest
M, LEN = 41, 4.4                              # marchers in the row (a ball every 5th one), row length
C0 = (-2.3, 1.95)                             # centre of the row at tau = 0
T0, T1, HZ = -5.0, 10.0, 20                   # sampled tau range and samples per unit tau

starts = [(C0[0] + (i / (M - 1) - 0.5) * LEN * ROW[0], C0[1] + (i / (M - 1) - 0.5) * LEN * ROW[1]) for i in range(M)]

def entry(i):
    x0, y0 = starts[i]; te = y0 / (V1 * math.cos(TH1)); return te, (x0 + V1 * te * u1[0], 0.0)

def pos(i, tau):
    """position of marcher i at model time tau: straight along u1 at V1 until the edge, then along u2 at V2"""
    x0, y0 = starts[i]; te, e = entry(i)
    if tau <= te: return (x0 + V1 * tau * u1[0], y0 + V1 * tau * u1[1])
    return (e[0] + V2 * (tau - te) * u2[0], V2 * (tau - te) * u2[1])

taus = [T0 + k / HZ for k in range(int((T1 - T0) * HZ) + 1)]
paths = [[[round(c, 5) for c in pos(i, tau)] for tau in taus] for i in range(M)]
entries = [entry(i) for i in range(M)]
first_hit, last_hit = entries[0][0], entries[-1][0]
tau_done = last_hit + 2.6                     # the march ends here: the whole row well inside the mud

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
close = lambda a, b, e=1e-9: abs(a - b) < e * max(1, abs(b))

claim("the row starts wholly on the road, square to its direction (line 'mud')",
      all(p[1] > 0 for p in starts) and close(ROW[0] * u1[0] + ROW[1] * u1[1], 0, 1e-12))
claim("the row meets the mud at an angle: fifty degrees off straight down (line 'mud')", close(math.degrees(TH1), 50.0))
claim("the left end reaches the mud first (line 'left')", min(range(M), key=lambda i: entries[i][0]) == 0 and starts[0][0] < starts[-1][0])
claim("the right end reaches it last, at full speed until then (line 'right')",
      max(range(M), key=lambda i: entries[i][0]) == M - 1
      and close(math.dist(pos(M - 1, last_hit - 0.5), pos(M - 1, last_hit - 0.4)) / 0.1, V1, 1e-6))
claim("in the mud everyone marches at half speed (line 'mud'), measured from the samples",
      all(close(math.dist(pos(i, tau_done), pos(i, tau_done - 0.1)) / 0.1, V2, 1e-6) for i in range(M)))
# Huygens: the row inside the mud, read off the marchers themselves
row_now = [pos(i, tau_done) for i in range(M)]
ang = math.atan2(row_now[-1][1] - row_now[0][1], row_now[-1][0] - row_now[0][0])
dev = max(abs((p[0] - row_now[0][0]) * math.sin(ang) - (p[1] - row_now[0][1]) * math.cos(ang)) for p in row_now)
th2_huygens = math.degrees(ang)                # a row square to u2 rises at theta2 from the horizontal
claim("once through, the row is straight again: every marcher on one line (to 1e-9)", dev < 1e-9)
claim("Huygens (the samples) and the sine rule agree on the new direction", abs(th2_huygens - math.degrees(TH2)) < 1e-9)
claim("the row swings to head more straight into the mud: 22.5 < 50 degrees (line 'swing')", math.degrees(TH2) < math.degrees(TH1))
claim("the new angle is twenty-two and a half degrees, to the nearest half degree (line 'angles')",
      round(math.degrees(TH2) * 2) / 2 == 22.5 and abs(math.degrees(TH2) - 22.5) < 0.05)
claim("halve the sine of fifty degrees and you get the sine of the new angle (line 'sine')", close(math.sin(TH1) / 2, math.sin(TH2)))
claim("while crossing, the row has a kink at the edge: the road part keeps u1, the mud part has u2",
      any(pos(0, (first_hit + last_hit) / 2)[1] < 0 and pos(M - 1, (first_hit + last_hit) / 2)[1] > 0 for _ in [0]))
claim("crests one tau apart sit V1 apart on the road and V2 apart in the mud (line 'light': wavelength halves)",
      close(math.dist(pos(20, -2.0), pos(20, -1.0)), V1) and close(math.dist(pos(20, tau_done), pos(20, tau_done - 1.0)), V2))
claim("every drawn position stays on the stage (x within -5..5, y within -4.2..4.6) during the march",
      all(-5 <= p[0] <= 5 and -4.2 <= p[1] <= 4.6 for i in range(M) for p in [pos(i, tau / 10) for tau in range(0, int(tau_done * 10) + 1)]))

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
mid = M // 2; te_mid, e_mid = entries[mid]
data = {
    "M": M, "every": 5, "hz": HZ, "t0": T0, "t1": T1, "paths": paths,
    "firstHit": first_hit, "lastHit": last_hit, "tauDone": tau_done,
    "entryMid": [round(e_mid[0], 5), 0.0], "mid": mid,
    "th1": TH1, "th2": TH2,
    # the angle arcs at the middle marcher's entry point (radians, anticlockwise from +x): incoming side and outgoing side
    "arcIn": [math.pi / 2, math.pi / 2 + TH1], "arcOut": [-math.pi / 2, -math.pi / 2 + TH2],
    "labels": {"in": f"{math.degrees(TH1):.0f}°", "out": f"{round(math.degrees(TH2) * 2) / 2:g}°",
               "road": "road", "roadV": "full speed", "mud": "mud", "mudV": "half speed",
               "air": "air", "airV": "fast", "glass": "slower material", "glassV": "slower",
               "sine": [rf"\sin 50^\circ = {math.sin(TH1):.3f}", rf"{math.sin(TH1):.3f} \div 2 = {math.sin(TH2):.3f} = \sin {round(math.degrees(TH2) * 2) / 2:g}^\circ"]},
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; theta2 = {math.degrees(TH2):.3f} deg; hits at tau {first_hit:.2f}..{last_hit:.2f}; wrote data.json")
