// Camera maths for the kit's 3D layer. Run: cd reels/remotion && node --test tools/test_cam3d.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatCam, orbitCam, momentK, blendCam, project, momentProblem } from '../src/kit/cam3d.ts';

const plane = (cx, cy, unit) => ({ cx, cy, unit, p: (x, y) => [cx + x * unit, cy - y * unit] });
const near = (a, b, tol, msg) => assert.ok(Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol, `${msg}: ${a} vs ${b}`);

test('flat maps the stage corners to Plane pixels', () => {
  for (const P of [plane(540, 835, 100), plane(100, 540, 560)]) {
    const c = flatCam(P, 0, 0);
    for (const [px, py] of [[60, 340], [1020, 340], [60, 1330], [1020, 1330], [540, 835]]) {
      const x = (px - P.cx) / P.unit, y = (P.cy - py) / P.unit;
      near(project(c, [x, y, 0]), [px, py], 0.01, `P ${P.cx},${P.cy},${P.unit}`);
    }
  }
});

test('flat drift moves plane points by under a pixel', () => {
  const P = plane(540, 835, 100);
  for (const t of [0, 3.7, 11.2, 25]) {
    const c = flatCam(P, t);
    for (const [x, y] of [[4.8, 4.95], [-4.8, -4.95], [4.8, -4.95]]) near(project(c, [x, y, 0]), P.p(x, y), 1, `t ${t}`);
  }
});

test('moment is 0 outside and 1 at its middle', () => {
  const m = { at: 10, dur: 2.5 };
  assert.equal(momentK(9.9, m), 0); assert.equal(momentK(12.6, m), 0); assert.equal(momentK(11.25, m), 1);
  assert.ok(momentK(10.5, m) > 0 && momentK(10.5, m) < 1);
  assert.equal(momentK(5, null), 0);
});

test('moment clamps inside the reel', () => {
  const m = { at: 10, dur: 3 };
  assert.equal(momentK(12, m, 12), 0);            // the reel's end (END_AT) arrives first: back to flat by then
  assert.equal(momentK(11, m, 12), 1);
});

test('blend at 0 and 1 returns the ends', () => {
  const P = plane(540, 835, 100); const a = flatCam(P, 0, 0), b = orbitCam({ az: 0.6, el: 0.5, fov: 30, framing: 9.9 });
  assert.deepEqual(blendCam(a, b, 0), a); assert.deepEqual(blendCam(a, b, 1), b);
});

test('orbit at az 0 el 0 looks along -z, centred', () => {
  const c = orbitCam({ az: 0, el: 0, fov: 30, framing: 9.9 });
  near(project(c, [0, 0, 0]), [540, 835], 0.01, 'origin at the stage centre');
  const pa = project(c, [0, 0, 1]), pb = project(c, [0, 0, -1]);
  near(pa, [540, 835], 0.01, 'a point toward the camera stays centred'); near(pb, [540, 835], 0.01, 'and one away');
});

test('a moment must last 2–3 s inside the reel', () => {
  assert.equal(momentProblem({ at: 40, dur: 2.5 }, 50), null);
  assert.match(momentProblem({ at: 40, dur: 1.4 }, 50), /1\.40 s/);               // too short
  assert.match(momentProblem({ at: 49, dur: 2.5 }, 50), /1\.00 s/);               // clamped by END_AT
  assert.match(momentProblem({ at: 51, dur: 2.5 }, 50), /0\.00 s/);               // starts after the end: no moment at all
  assert.match(momentProblem({ at: 10, dur: 4 }, 50), /4\.00 s/);                 // too long
  assert.equal(momentProblem(null, 50), null);                                    // 3D topics have none
});
