"""projectile-45: a ball thrown at speed v from the ground, no air. The motion is simulated (RK4, forces in, positions out)
and every number the voice or the screen states is checked against the closed form R = v² sin 2θ / g and T = 2 v sin θ / g.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
"""
import json, math, os, sys

g, v0 = 9.81, 20.0
ANGLES = [15, 30, 45, 60, 75]
DT, HZ = 1e-3, 60

def fly(theta_deg, dt=DT, hz=HZ):
    """RK4 from the origin at speed v0 until it comes back to y = 0. Returns (range, time, samples [x, y] at hz, max |energy drift|)."""
    th = math.radians(theta_deg); s = [0.0, 0.0, v0 * math.cos(th), v0 * math.sin(th)]    # x, y, vx, vy
    f = lambda s: [s[2], s[3], 0.0, -g]                                                    # gravity only: no drag
    t, nxt, out, drift = 0.0, 0.0, [], 0.0
    e0 = 0.5 * v0 * v0
    while True:
        if t >= nxt - 1e-12: out.append([s[0], s[1]]); nxt += 1 / hz
        k1 = f(s); k2 = f([a + dt / 2 * b for a, b in zip(s, k1)]); k3 = f([a + dt / 2 * b for a, b in zip(s, k2)]); k4 = f([a + dt * b for a, b in zip(s, k3)])
        n = [a + dt / 6 * (b + 2 * c + 2 * d + e) for a, b, c, d, e in zip(s, k1, k2, k3, k4)]
        if n[1] < 0:                                         # crossed the ground: interpolate the landing
            k = s[1] / (s[1] - n[1]); x = s[0] + (n[0] - s[0]) * k; T = t + dt * k
            out.append([x, 0.0]); return x, T, out, drift
        s, t = n, t + dt
        drift = max(drift, abs(0.5 * (s[2] ** 2 + s[3] ** 2) + g * s[1] - e0) / e0)

closedR = lambda th: v0 ** 2 * math.sin(2 * math.radians(th)) / g
closedT = lambda th: 2 * v0 * math.sin(math.radians(th)) / g
sim = {a: fly(a) for a in ANGLES}
R = {a: sim[a][0] for a in ANGLES}; T = {a: sim[a][1] for a in ANGLES}
# an independent scan, every degree from 1 to 89, at a coarser step
scan = {a: fly(a, dt=2e-3, hz=1)[0] for a in range(1, 90)}

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})
rel = lambda a, b: abs(a - b) / b
for a in ANGLES:
    claim(f"{a}°: simulated range {R[a]:.3f} m = v² sin 2θ / g = {closedR(a):.3f} m, time {T[a]:.3f} s = 2v sin θ / g = {closedT(a):.3f} s (within 0.1%)",
          rel(R[a], closedR(a)) < 1e-3 and rel(T[a], closedT(a)) < 1e-3)
claim("energy is conserved along every flight (½v² + g·y within 0.1% of ½v0²)", all(sim[a][3] < 1e-3 for a in ANGLES))
claim(f"all five throws leave at the same speed {v0:g} m/s (line 'five')", all(abs(math.hypot(v0 * math.cos(math.radians(a)), v0 * math.sin(math.radians(a))) - v0) < 1e-9 for a in ANGLES))
claim(f"forty-five lands farthest of the five: {R[45]:.2f} m > {R[30]:.2f}, {R[60]:.2f} > {R[15]:.2f}, {R[75]:.2f} (line 'far')",
      R[45] > max(R[30], R[60]) and min(R[30], R[60]) > max(R[15], R[75]))
claim(f"the farthest range is v²/g = {v0 ** 2 / g:.2f} m, which the voice rounds to {v0 ** 2 / g:.1f} m = 'forty point eight' (line 'far')", f"{R[45]:.1f}" == "40.8" and f"{v0 ** 2 / g:.1f}" == "40.8")
claim(f"fifteen and seventy-five land together: {R[15]:.3f} m and {R[75]:.3f} m (within 0.1%) (line 'pairs')", rel(R[15], R[75]) < 1e-3)
claim(f"thirty and sixty land together: {R[30]:.3f} m and {R[60]:.3f} m (within 0.1%) (line 'pairs')", rel(R[30], R[60]) < 1e-3)
claim("for every whole angle from 1° to 89°, θ and 90° − θ land together (within 0.2%) (line 'sum')", all(rel(scan[a], scan[90 - a]) < 2e-3 for a in range(1, 90)))
best = max(scan, key=scan.get)
claim(f"scanning every whole degree, the farthest throw is {best}° (line 'close')", best == 45)
claim("sine of twice the angle is 1 at 45° and less than 1 at every other whole degree (lines 'peak', 'close')",
      abs(math.sin(math.radians(90)) - 1) < 1e-12 and all(math.sin(math.radians(2 * a)) < 1 - 1e-9 for a in range(1, 90) if a != 45))
claim("twice 45 is 90, and half of 90 is 45 (line 'close')", 2 * 45 == 90 and 90 / 2 == 45)
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if not all(c["ok"] for c in claims):
    print("claims failed; data.json not written"); sys.exit(1)

rmax = v0 ** 2 / g
XU, YU = 9.0, 5.5                                  # the range-vs-angle plot is drawn 9 units wide and 5.5 tall
plot = [[round(a / 90 * XU, 4), round(closedR(a) / rmax * YU, 4)] for a in range(0, 91)]
mark = lambda a: [round(a / 90 * XU, 4), round(closedR(a) / rmax * YU, 4)]
r6 = lambda rows: [[round(x, 4), round(y, 4)] for x, y in rows]
data = {
    "hz": HZ, "v": v0, "angles": ANGLES,
    "throws": [{"deg": a, "t": T[a], "range": R[a], "samples": r6(sim[a][2])} for a in ANGLES],
    "launch": {str(a): [round(6.5 * math.cos(math.radians(a)), 4), round(6.5 * math.sin(math.radians(a)), 4)] for a in ANGLES},
    "launchLabel": {str(a): [round(8.6 * math.cos(math.radians(a)), 4), round(8.6 * math.sin(math.radians(a)), 4)] for a in ANGLES},
    "labels": {"deg": {str(a): f"{a}°" for a in ANGLES}, "range": {str(a): f"{R[a]:.1f} m" for a in ANGLES},
               "speed": f"{v0:g} m/s", "noAir": "no air",
               "pair1": "15° + 75° = 90°", "pair2": "30° + 60° = 90°", "peak": "2θ = 90°", "best": "θ = 45°",
               "ticks": {"0": "0°", "45": "45°", "90": "90°"}, "axis": "range"},
    "ground": [[0, 0], [round(rmax * 1.03, 3), 0]],
    "plot": {"curve": plot, "marks": {str(a): mark(a) for a in ANGLES}, "peak": mark(45), "x": XU, "y": YU,
             "tick": {"0": [0, 0], "45": [XU / 2, 0], "90": [XU, 0]}},
    "claims": [c["claim"] for c in claims],
}
json.dump(data, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w"), ensure_ascii=False)
print(f"all {len(claims)} claims hold; wrote data.json")
