// Tests for kit/geo3d.ts (three.js geometry builders). Run: cd reels/remotion && node --test tools/test_geo3d.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solidGeometry } from '../src/kit/geo3d.ts';

test('a bevelled Solid keeps its outline: x/y bounds equal the points (labels stay on it)', () => {
  const g = solidGeometry([[0, 0], [1, 0], [1, 1], [0, 1]], 0.3, 0.05);
  g.computeBoundingBox(); const b = g.boundingBox;
  for (const [got, want] of [[b.min.x, 0], [b.min.y, 0], [b.max.x, 1], [b.max.y, 1]]) assert.ok(Math.abs(got - want) < 1e-6, `${got} vs ${want}`);
  assert.ok(Math.abs(b.min.z + 0.15) < 1e-6 && Math.abs(b.max.z - 0.15) < 1e-6, `z ${b.min.z}..${b.max.z}`);
});
