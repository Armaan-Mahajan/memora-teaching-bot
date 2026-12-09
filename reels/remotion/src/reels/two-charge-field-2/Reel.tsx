// two-charge-field-2 — "What does the field of two charges look like?": one charge's field, the inverse square, a second
// charge, two arrows added tip to tail at one point, then the field lines traced from + to − all round the axis in 3D.
// A 3D topic (topics.json visual "3d"): orbit camera, no MOMENT. Every vertex, arrow and label comes from data.json
// (compute.py); every beat comes from the voice. Arrows lie in the z = 0 plane, and the camera stays near face-on while
// they are read.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, Stage3D, TeachShell, Tube, beats, camAt, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 135);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  one: B.line('one'), out: B.word('one', 'out'), far: B.line('far'), quarter: B.word('far', 'quarter'), neg: B.line('neg'),
  points: B.word('neg', 'points'), pick: B.line('pick'), arrow: B.word('pick', 'each'), sum: B.line('sum'), sumWord: B.word('sum', 'sum'),
  follow: B.line('follow'), lines: B.line('lines'), land: B.word('lines', 'land'), count: B.line('count'), spin: B.line('spin'),
  close: B.line('close'),
};
export const REVEAL_AT = t.close;

type Vec = { from: number[]; to: number[] };
type Seg = { from: V3; to: V3 };
const QP = D.qp as V3, QM = D.qm as V3;
const RAD = D.radial as Seg[], RIN = D.radialIn as Seg[];
const LINES = D.lines as { polar: number; pts: V3[] }[];
const PL = D.probeLine as V3[];
const v2 = (v: Vec) => ({ from: v.from as [number, number], to: v.to as [number, number] });
const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const part = (pts: V3[], k: number): V3[] => {       // the first fraction k of a polyline
  if (k <= 0) return []; const x = k * (pts.length - 1), i = Math.floor(x);
  return i >= pts.length - 1 ? pts : [...pts.slice(0, i + 1), mix(pts[i], pts[i + 1], x - i)]; };

const camFn = (s: number): Cam => {
  const wide = move(s, t.lines, 1.6), turn = move(s, t.spin, Math.max(2, B.lineEnd('spin') - t.spin));
  return orbitCam({ az: -0.22 + 0.012 * s + 1.7 * turn, el: lerp(0.16, 0.3, wide), fov: 32, framing: lerp(6.4, 8.6, wide) }); };

const SFX: Sfx[] = [
  { at: t.sumWord, kind: 'pop', volume: 0.3 },
  { at: t.land, kind: 'tick', volume: 0.25 },
  { at: t.count, kind: 'chime', volume: 0.28 },
];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const radOut = move(s, t.one + 0.2, 1.2), radIn = move(s, t.neg + 0.3, 1.2);
  const fieldDim = lerp(1, 0.4, enter(s, t.far, 0.4)) * lerp(1, 0.55, enter(s, t.pick, 0.4)) * exit(s, t.lines + 0.6, 0.6);
  const minusIn = enter(s, t.neg, 0.4);
  // flow: little beads riding each straight line, outward from +, inward to − (direction of the field)
  const flow = (s * 0.45) % 1;
  // arrows
  const farIn = enter(s, t.far + 0.1, 0.4) * exit(s, t.neg + 0.3, 0.4);
  const pickIn = enter(s, t.arrow - 0.1, 0.4) * exit(s, t.lines + 0.4, 0.5);
  const slide = move(s, t.sum + 0.1, 0.9);
  const em = v2(D.em as Vec), emT = v2(D.emTail as Vec);
  const emNow = { from: [lerp(em.from[0], emT.from[0], slide), lerp(em.from[1], emT.from[1], slide)] as [number, number],
    to: [lerp(em.to[0], emT.to[0], slide), lerp(em.to[1], emT.to[1], slide)] as [number, number] };
  const sumIn = enter(s, t.sumWord, 0.4) * exit(s, t.lines + 0.4, 0.5);
  // field lines: the probe's line on "follow", then all of them on "lines"
  const pk = move(s, t.follow + 0.4, Math.max(1.2, t.lines - t.follow - 0.4));
  const lk = move(s, t.lines + 0.1, Math.max(1.5, t.land - t.lines + 0.4));
  // 2D labels
  const cam = camAt(P, camFn, s);
  const lab = (p: V3) => project(cam, p);
  const [px, py] = lab(QP), [mx, my] = lab(QM);
  const near = v2(D.near as Vec), far = v2(D.far as Vec);
  const [nx, ny] = lab([near.to[0], near.to[1], 0]), [fx, fy] = lab([far.to[0], far.to[1], 0]);
  const sm = v2(D.sum as Vec); const [sx, sy] = lab([sm.to[0], sm.to[1], 0]);
  const countIn = enter(s, t.count, 0.3) * exit(s, t.spin + 0.3, 0.3);
  const tag = (x: number, y: number, text: string, color: string, o: number, size = 44, dy = 0) =>
    <div style={{ position: 'absolute', left: x - 160, width: 320, top: y - size / 2 + dy, textAlign: 'center', fontFamily: FONT, fontSize: size,
      fontWeight: 800, color, opacity: o }}>{text}</div>;

  return <TeachShell vo={vo} title="What does the field of *two charges* look like?" reveal={{ at: REVEAL_AT, text: 'The field is the *sum* of both arrows' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} cam={camFn}>
        <Ball at={QP} r={42} color={C.blueL} opacity={enter(s, 0.1, 0.4)} />
        <Ball at={QM} r={42} color={C.violetL} opacity={minusIn} />
        {RAD.map((l, i) => <React.Fragment key={'o' + i}>
          <Tube path={[l.from, mix(l.from, l.to, radOut)]} r={6} color={C.blueL} opacity={fieldDim} />
          {radOut > 0.99 && fieldDim > 0.05 && <Ball at={mix(l.from, l.to, flow)} r={11} color={C.blueL} opacity={fieldDim} />}
        </React.Fragment>)}
        {RIN.map((l, i) => <React.Fragment key={'i' + i}>
          <Tube path={[mix(l.to, l.from, radIn), l.to]} r={6} color={C.violetL} opacity={fieldDim * minusIn} />
          {radIn > 0.99 && fieldDim > 0.05 && <Ball at={mix(l.to, l.from, flow)} r={11} color={C.violetL} opacity={fieldDim} />}
        </React.Fragment>)}
        <Arrow3D from={near.from} to={near.to} color={C.blueL} width={46} opacity={farIn} z={0.1} />
        <Arrow3D from={far.from} to={far.to} color={C.amber} width={46} opacity={farIn} z={0.1} />
        <Ball at={D.probe as V3} r={20} color={C.text} opacity={pickIn} />
        <Arrow3D {...v2(D.ep as Vec)} color={C.blueL} width={44} opacity={pickIn} z={0.15} />
        <Arrow3D {...emNow} color={C.violetL} width={44} opacity={pickIn} z={0.2} />
        <Arrow3D {...sm} color={C.amber} width={52} opacity={sumIn} z={0.25} />
        {pk > 0 && <Tube path={part(PL, pk)} r={9} color={C.amber} />}
        {lk > 0 && LINES.map((l, i) => <Tube key={'L' + i} path={part(l.pts, lk)} r={6} color={C.blueL} />)}
      </Stage3D>
      {tag(px, py, D.labels.plus, C.bg, enter(s, 0.3, 0.3), 64, -4)}
      {tag(mx, my, D.labels.minus, C.bg, minusIn, 64, -6)}
      {tag(nx - 50, ny - 40, D.labels.near, C.blueL, farIn)}
      {tag(fx + 50, fy - 50, D.labels.far, C.amber, farIn * enter(s, t.quarter, 0.3))}
      {tag(sx + 40, sy - 56, D.labels.sum, C.amber, sumIn)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1240, textAlign: 'center', fontFamily: FONT, fontSize: 48, fontWeight: 800,
        color: C.amber, opacity: countIn }}>{D.labels.count}</div>
    </AbsoluteFill>
  </TeachShell>; };
