// Tests for kit/mesh3d.ts (pure mesh helpers). Run: node --test tools/test_mesh3d.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weldNormals } from '../src/kit/mesh3d.ts';

const near = (a, b, e = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) < e);
const at = (n, i) => [n[3 * i], n[3 * i + 1], n[3 * i + 2]];

test('a seam whose two sides face opposite ways (a Möbius join) gets one shared normal, sign kept per side', () => {
  const pos = [0, 0, 0, 1, 0, 0, 0, 0, 0];               // vertices 0 and 2 coincide
  const nrm = [0, 0.6, 0.8, 0, 0, 1, 0, -0.8, -0.6];     // 0 and 2 point roughly opposite
  weldNormals(pos, nrm);
  const a = at(nrm, 0), c = at(nrm, 2), s = Math.SQRT1_2;
  assert.ok(near(a, [0, s, s]), `got ${a}`);
  assert.ok(near(c, [0, -s, -s]), `got ${c}`);
  assert.ok(near(at(nrm, 1), [0, 0, 1]));               // no twin: unchanged
});

test('a seam whose sides agree (a plain closed band) is averaged', () => {
  const pos = [2, 1, 0, 2, 1, 0];
  const nrm = [1, 0, 0, 0, 1, 0];
  weldNormals(pos, nrm);
  const s = Math.SQRT1_2;
  assert.ok(near(at(nrm, 0), [s, s, 0]) && near(at(nrm, 1), [s, s, 0]));
});
