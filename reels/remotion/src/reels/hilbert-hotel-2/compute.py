"""hilbert-hotel-2: the rooms, the moves and every claim of "A full hotel still has room", checked and written to data.json.

Run: python3 compute.py   (exits non-zero if any claim fails; data.json is only written when all pass)
Plane units: room k's centre is at x = k - 5.5 (rooms 1..10 span the stage; 11 and 12 run off the right edge, to show the
corridor keeps going). Rooms are tall slabs; a guest stands at the room's centre.
The infinite claims are checked on the first N natural numbers for the maps themselves (one-to-one, where they land) and
by the algebra that makes them hold for every n (n + 1 > 1; 2n is even, so no odd room is ever hit).
"""
import json, os, sys

N = 100_000
SHOWN = 12                      # rooms drawn (1..10 on screen, 11-12 fading off the right edge)
W, H, FLOOR = 0.8, 4.4, -2.6    # room width, height, bottom (plane units)
GUEST_Y = 0.0

def room_x(k): return k - 5.5
shift = lambda n: n + 1
double = lambda n: 2 * n

rooms = [{"n": k, "x": room_x(k), "pts": [[room_x(k) - W / 2, FLOOR], [room_x(k) + W / 2, FLOOR], [room_x(k) + W / 2, FLOOR + H], [room_x(k) - W / 2, FLOOR + H]]}
         for k in range(1, SHOWN + 1)]

claims = []
def claim(text, ok): claims.append({"claim": text, "ok": bool(ok)})

nat = range(1, N + 1)
claim("every room has exactly one guest at the start: guest k in room k (line 'guests')", len({k for k in nat}) == N)
img_shift = [shift(n) for n in nat]
claim("moving one room up is one-to-one: no two guests land in the same room (line 'arrive')", len(set(img_shift)) == N)
claim("room one goes to two, two to three, three to four (line 'example')", [shift(1), shift(2), shift(3)] == [2, 3, 4])
claim("everyone gets a room: n + 1 is a room number for every n, so nobody's left over (lines 'rule', 'empty')",
      all(isinstance(m, int) and m >= 1 for m in img_shift))
claim("room one is empty after the move: n + 1 = 1 has no solution n >= 1 (line 'empty')", 1 not in set(img_shift) and all(m >= 2 for m in img_shift))
claim("every other room is taken after the move: rooms 2..N+1 are all hit", set(img_shift) == set(range(2, N + 2)))
img_double = [double(n) for n in nat]
claim("doubling is one-to-one: no two guests share a room (line 'double')", len(set(img_double)) == N)
claim("one goes to two, three to six (line 'double')", double(1) == 2 and double(3) == 6)
claim("after doubling, every odd room is free: 2n is never odd (line 'odd')", all(m % 2 == 0 for m in img_double))
claim("after doubling, every even room is taken (up to 2N)", set(img_double) == set(range(2, 2 * N + 1, 2)))
odd = [2 * j - 1 for j in nat]
claim("there are endless odd rooms: passenger j takes room 2j - 1, one-to-one, all odd (lines 'odd', 'fill')",
      len(set(odd)) == N and all(m % 2 == 1 for m in odd))
claim("the bus fits with nobody doubled up: odd rooms (passengers) and even rooms (old guests) never meet (line 'fill')",
      not set(odd) & set(img_double))
claim("after the bus, every room up to 2N is full again (line 'payoff')", set(odd) | set(img_double) == set(range(1, 2 * N + 1)))
claim("the drawn rooms sit one unit apart and fit the stage (rooms 1-10 inside x -5..5)",
      all(abs(rooms[i + 1]["x"] - rooms[i]["x"] - 1) < 1e-12 for i in range(SHOWN - 1)) and room_x(1) - W / 2 > -5 and room_x(10) + W / 2 < 5)

failed = [c for c in claims if not c["ok"]]
for c in claims: print(("  ok   " if c["ok"] else "  FAIL ") + c["claim"])
if failed:
    print(f"{len(failed)} claim(s) failed; data.json not written"); sys.exit(1)
data = {
    "rooms": rooms, "W": W, "H": H, "floor": FLOOR, "guestY": GUEST_Y,
    "shift": {str(k): shift(k) for k in range(1, SHOWN + 1)},
    "double": {str(k): double(k) for k in range(1, SHOWN + 1)},
    "odd": [k for k in range(1, SHOWN + 1) if k % 2 == 1],
    "labels": {"rooms": [str(k) for k in range(1, SHOWN + 1)], "shift": r"n \mapsto n+1", "double": r"n \mapsto 2n",
               "empty": "empty", "odd": "odd rooms free", "example": [f"{k} → {shift(k)}" for k in (1, 2, 3)],
               "doubleEx": [f"{k} → {double(k)}" for k in (1, 3)]},
    "claims": claims,
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json"), "w") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"all {len(claims)} claims hold; wrote data.json")
