// shell-theorem-2 — "Where does a planet pull from?": a hollow shell pulls a ball outside; squashed to a point, the pull
// is the same. Then why: patches, sideways pulls cancelling in pairs, and inside, Newton's double cone: the far cap is
// bigger by exactly the distance squared, so the pulls cancel to zero. A 3D topic (topics.json visual "3d"): orbit camera,
// no MOMENT. Every vertex, arrow and label comes from data.json (compute.py); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, Stage3D, Surface, TeachShell, Tube, beats, enter, exit, lerp, move, orbitCam, plane } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 170);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  shell: B.line('shell'), squash: B.line('squash'), point: B.word('squash', 'point'), same: B.line('same'), two: B.word('same', 'two'),
  patches: B.line('patches'), split: B.word('patches', 'split'), each: B.line('each'), pairs: B.line('pairs'), cancel: B.word('pairs', 'cancel'),
  left: B.line('left'), inside: B.line('inside'), cone: B.line('cone'), match: B.line('match'), matchWord: B.word('match', 'cancel'),
  zero: B.line('zero'), zeroWord: B.word('zero', 'zero'), close: B.line('close'),
};
export const REVEAL_AT = t.close;

type Vec = { from: number[]; to: number[] };
const SQ = D.squash as V3[][][], DOTS = D.dots as V3[], CAPN = D.capN as V3[][], CAPF = D.capF as V3[][], EDGES = D.edges as V3[][];
const OUT = D.out as V3, IN = D.in as V3, NS = SQ.length;
const PAIR = [32, 33];                       // one pair of patches near the equator: twins under the half turn
const v2 = (v: Vec) => ({ from: v.from as [number, number], to: v.to as [number, number] });

// the squash: through compute.py's stages to a point on "squash", back out on "patches"
const squashK = (s: number) => move(s, t.squash + 0.1, Math.max(1, t.point - t.squash + 0.2)) - move(s, t.patches, 0.9);
const shellAt = (k: number): V3[][] => {
  const m = k * (NS - 1), i = Math.min(NS - 2, Math.floor(m)), f = m - i, a = SQ[i], b = SQ[i + 1];
  return a.map((row, r) => row.map((p, c) => [lerp(p[0], b[r][c][0], f), lerp(p[1], b[r][c][1], f), lerp(p[2], b[r][c][2], f)] as V3)); };

const camFn = (s: number): Cam => {
  const turn = move(s, t.cone, 1.4) - move(s, t.zero + 0.3, 1.2);
  return orbitCam({ az: -0.18 + 0.008 * s + 0.75 * turn, el: 0.2 + 0.3 * turn, fov: 30, framing: 4.25, target: [0.45, 0, 0] }); };

const SFX: Sfx[] = [
  { at: t.two, kind: 'tick', volume: 0.25 },
  { at: t.matchWord, kind: 'pop', volume: 0.3 },
  { at: t.zeroWord, kind: 'chime', volume: 0.28 },
];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const sk = squashK(s);
  const dotsIn = enter(s, t.split, 0.5) * exit(s, t.cone + 0.3, 0.4) + enter(s, t.zero, 0.4) * exit(s, t.close + 0.4, 0.4);
  const shellO = lerp(0.85, 0.25, enter(s, t.split, 0.5)) * lerp(1, 0.55, enter(s, t.inside, 0.5));
  // the ball: outside, then in on "inside"
  const goIn = move(s, t.inside + 0.1, 1.2);
  const ball: V3 = [lerp(OUT[0], IN[0], goIn), 0, 0];
  const tubesIn = enter(s, t.each, 0.4) * exit(s, t.left + 0.4, 0.4) + enter(s, t.zero + 0.2, 0.4) * exit(s, t.close + 0.4, 0.4);
  const pairIn = enter(s, t.pairs, 0.3) * exit(s, t.left + 0.3, 0.3);
  const arrowIn = enter(s, t.shell + 0.4, 0.4) * exit(s, t.patches + 0.2, 0.3) + enter(s, t.left + 0.3, 0.4) * exit(s, t.inside + 0.2, 0.3);
  const pointIn = enter(s, t.same, 0.4) * exit(s, t.patches + 0.2, 0.3);
  const coneIn = enter(s, t.cone + 0.3, 0.5) * exit(s, t.zero + 0.3, 0.4);
  // the planet on the last line: the squash stages as nested shells
  const planetIn = enter(s, t.close, 0.6);
  const row = (text: string, color: string, o: number, top: number) => <div style={{ position: 'absolute', left: 0, right: 0, top,
    textAlign: 'center', fontFamily: FONT, fontSize: 46, fontWeight: 800, color, opacity: o }}>{text}</div>;
  const readShell = enter(s, t.shell + 0.6, 0.4) * exit(s, t.patches + 0.2, 0.3) + enter(s, t.left + 0.4, 0.4) * exit(s, t.inside + 0.2, 0.3);

  return <TeachShell vo={vo} title="Where does a *planet* pull from?" reveal={{ at: REVEAL_AT, text: 'From outside, all its mass acts at the *centre*' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} cam={camFn}>
        <Ball at={ball} r={30} color={C.text} opacity={enter(s, 0.1, 0.4)} />
        {DOTS.map((d, i) => <Ball key={'d' + i} at={d} r={PAIR.includes(i) && pairIn > 0 ? 26 : 13} color={PAIR.includes(i) && pairIn > 0 ? C.amber : C.blueL} opacity={dotsIn} />)}
        {tubesIn > 0 && DOTS.map((d, i) => <Tube key={'t' + i} path={[ball, d]} r={3} color={C.violetL} opacity={tubesIn * (PAIR.includes(i) && pairIn > 0 ? 0 : 0.8 - 0.55 * pairIn)} />)}
        {pairIn > 0 && PAIR.map(i => <Tube key={'p' + i} path={[ball, DOTS[i]]} r={11} color={C.amber} opacity={pairIn} />)}
        {coneIn > 0 && <>
          <Surface grid={CAPN} color={C.amber} opacity={Math.min(0.999, coneIn)} />
          <Surface grid={CAPF} color={C.amber} opacity={Math.min(0.999, coneIn)} />
          {EDGES.map((e, i) => <Tube key={'e' + i} path={e} r={3} color={C.amber} opacity={coneIn} />)}
        </>}
        <Arrow3D {...v2(D.pullOut as Vec)} color={C.amber} width={48} z={1.2} opacity={arrowIn} />
        <Arrow3D {...v2(D.pullPoint as Vec)} color={C.violetL} width={48} z={1.2} opacity={pointIn} />
        {planetIn > 0 && SQ.slice(1).map((g, i) => <Surface key={'n' + i} grid={g} color={i % 2 ? C.violetL : C.blueL} opacity={Math.min(0.999, planetIn) * 0.5} />)}
        <Surface grid={shellAt(sk)} color={C.blueL} opacity={shellO} />
      </Stage3D>
      {row(D.labels.shell, C.amber, readShell, 1180)}
      {row(D.labels.point, C.violetL, pointIn * enter(s, t.two, 0.3), 1240)}
      {row(D.labels.far, C.amber, enter(s, t.match, 0.3) * exit(s, t.zero + 0.2, 0.3), 1236)}
      {row(D.labels.inside, C.green, enter(s, t.zeroWord, 0.3) * exit(s, t.close + 0.3, 0.3), 1236)}
    </AbsoluteFill>
  </TeachShell>; };
