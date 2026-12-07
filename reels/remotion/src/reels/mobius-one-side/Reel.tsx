// mobius-one-side — "How many sides does this have?": a strip gets half a twist and is taped; a pen line down the middle
// comes back on the other face, and a second loop brings it home, so the line covers both "sides": there is only one.
// A 3D topic (topics.json visual "3d"): full orbit camera, no MOMENT. Every vertex comes from data.json (compute.py);
// every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, Stage3D, Surface, TeachShell, Tube, beats, camAt, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 155);             // only the unit matters here: px sizes → world units (the ring is ~5.4 wide)
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  join: B.line('join'), tape: B.word('join', 'tape'), walk: B.line('walk'), draw: B.word('walk', 'draw'),
  other: B.word('back', 'other'), again: B.line('again'), home: B.word('again', 'home'), never: B.line('never'),
  so: B.line('so'), why: B.line('why'), swaps: B.word('why', 'swaps'), whyEnd: B.lineEnd('why'),
  twice: B.line('twice'), cancel: B.word('twice', 'cancel'), close: B.line('close'),
};
export const REVEAL_AT = t.so;              // the title swaps to the answer on "So there's only one side"

const GRIDS = D.grids as V3[][][];
const PEN = D.pen as number[][];            // [x, y, z, nx, ny, nz] over two loops
const LOOP = D.loopSamples;
const NT = D.twistStages, NS = GRIDS.length;
const TRAIL_UP = 7, TRAIL_R = 4.5, PEN_R = 13, NEEDLE = 1.1;   // px, px, px, world units

// the build-up: twist while straight, then bend into the ring (blend of neighbouring compute.py stages)
const twistK = (s: number) => move(s, t.join + 0.1, 1.3);
const bendK = (s: number) => move(s, t.tape - 0.2, 1.7);
const stage = (s: number) => (NT - 1) * twistK(s) + (NS - NT) * bendK(s);
const stripAt = (m: number): V3[][] => {
  const i = Math.min(NS - 2, Math.floor(m)), k = m - i, a = GRIDS[i], b = GRIDS[i + 1];
  return a.map((row, r) => row.map((p, c) => [lerp(p[0], b[r][c][0], k), lerp(p[1], b[r][c][1], k), lerp(p[2], b[r][c][2], k)] as V3)); };

// the pen: loop one on "walk"→"other", loop two on "again"→"home"; the flip demo runs the same path on "why" and "twice"
const ARRIVE1 = t.other, ARRIVE2 = t.home;
const PEN_AT = Math.max(t.draw + 0.2, t.tape + 1.6);       // never before the ring has closed (bendK ends at tape + 1.5)
const penK = (s: number) => LOOP * (move(s, PEN_AT, ARRIVE1 - PEN_AT) + move(s, t.again + 0.1, ARRIVE2 - t.again - 0.1));
const flipK = (s: number) => LOOP * (move(s, t.swaps - 0.2, t.whyEnd - t.swaps + 0.1) + move(s, t.twice + 0.1, t.cancel - t.twice - 0.1));
const sample = (k: number) => {
  const i = Math.max(0, Math.min(PEN.length - 2, Math.floor(k))), f = Math.max(0, Math.min(1, k - i)), a = PEN[i], b = PEN[i + 1];
  const q = a.map((v, j) => lerp(v, b[j], f)); const n = Math.hypot(q[3], q[4], q[5]) || 1;
  return { p: [q[0], q[1], q[2]] as V3, n: [q[3] / n, q[4] / n, q[5] / n] as V3 }; };
const off = (p: V3, n: V3, d: number): V3 => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];

// the camera: level with the straight strip, rising and zooming in as it closes into a ring, a slow orbit throughout;
// it dips under the ring as the pen arrives on the other face, and comes back up for the second loop
const camFn = (s: number): Cam => {
  const b = bendK(s);
  const dip = move(s, ARRIVE1 - 1.3, 1.1) - move(s, t.again + 0.2, 1.3);
  return orbitCam({ az: -0.35 + 0.045 * s, el: lerp(0.16, 0.6, b) - 1.1 * dip, fov: 32, framing: lerp(14.5, 6.6, b) }); };

const SFX: Sfx[] = [
  { at: t.tape + 1.4, kind: 'tick', volume: 0.25 },
  { at: ARRIVE1, kind: 'pop', volume: 0.3 },
  { at: ARRIVE2, kind: 'chime', volume: 0.3 },
];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const unit = P.unit;
  const strip = stripAt(stage(s));
  const k = penK(s), pen = sample(k);
  // the line the pen leaves: a hair off the paper on the pen's side, so it shows on one face only
  const trail = (from: number, to: number): V3[] => {
    const pts: V3[] = []; for (let i = Math.ceil(from); i < to; i++) { const q = PEN[i]; pts.push(off([q[0], q[1], q[2]], [q[3], q[4], q[5]], TRAIL_UP / unit)); }
    const e = sample(to); pts.push(off(e.p, e.n, TRAIL_UP / unit)); return pts; };
  const drawn = k > 0.05 ? trail(0, k) : [];
  const penIn = enter(s, PEN_AT - 0.3, 0.3) * exit(s, t.swaps - 0.3, 0.4);
  // the flip demo: a needle standing out of the paper on the pen's side
  const fk = flipK(s), f = sample(fk);
  const needleIn = enter(s, t.swaps - 0.5, 0.3) * exit(s, t.close + 0.8, 0.5);
  const tip = off(f.p, f.n, NEEDLE);
  // 2D: a label pinned to the pen where it arrives, and the lap readout
  const c = camAt(P, camFn, s);
  const home = sample(LOOP); const [lx, ly] = project(c, off(home.p, home.n, PEN_R / unit));
  const otherIn = enter(s, ARRIVE1, 0.3) * exit(s, t.again + 0.3, 0.3);
  const lap = s < ARRIVE1 ? '' : s < t.again ? '1 lap' : s < ARRIVE2 ? '' : s < t.swaps ? '2 laps: back home' :
    fk < LOOP ? '' : s < t.twice ? '1 lap: flipped' : fk >= 2 * LOOP - 0.01 ? '2 laps: flipped back' : '';
  const lapCol = s < t.again || (s >= t.swaps && s < t.twice) ? C.violetL : C.amber;

  return <TeachShell vo={vo} title="How many *sides* does this have?" reveal={{ at: REVEAL_AT, text: 'A _Möbius strip_ has only *one side*' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} cam={camFn}>
        <Surface grid={strip} color={C.blueL} opacity={enter(s, 0.15, 0.5)} />
        {drawn.length > 1 && <Tube path={drawn} r={TRAIL_R} color={C.amber} />}
        <Ball at={off(pen.p, pen.n, PEN_R / unit)} r={PEN_R} color={C.text} opacity={penIn} />
        {needleIn > 0 && <>
          <Tube path={[off(f.p, f.n, 0.03), tip]} r={9} color={C.violetL} opacity={needleIn} />
          <Ball at={tip} r={24} color={C.violetL} opacity={needleIn} />
        </>}
      </Stage3D>
      <div style={{ position: 'absolute', left: lx - 150, width: 300, top: ly + 24, textAlign: 'center', fontFamily: FONT, fontSize: 40,
        fontWeight: 800, color: C.violetL, opacity: otherIn }}>other face</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1240, textAlign: 'center', fontFamily: FONT, fontSize: 48, fontWeight: 800,
        color: lapCol, opacity: lap ? 1 : 0 }}>{lap}</div>
    </AbsoluteFill>
  </TeachShell>; };
