// charge-helix-2: "Pushed every instant, it never speeds up". Picture-first: an electron sent off at 75° to a 1 mT field
// coils round it; the push is always sideways, so the speed stays 2000 km/s; down the field it's a circle, along it a
// steady drift; circle plus drift is a spring. A 3D topic (topics.json visual "3d"): orbit camera, no MOMENT.
// The motion is compute.py's RK4 simulation played back at one constant slow-down, labelled on screen; every vertex and
// label comes from data.json, every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, Halo, SERIF, Stage3D, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project, sampleAt } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 100);             // 1 world unit = 1 cm; only the unit matters (px sizes → world units)
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  send: B.word('send', 'send'), round: B.line('round'), push: B.line('push'), sideways: B.word('push', 'sideways'),
  speed: B.line('speed'), two: B.word('speed', 'two'), circle: B.line('circle'), circleW: B.word('circle', 'circle'),
  along: B.line('along'), drifts: B.word('along', 'drifts'), payoff: B.line('payoff'), spring: B.word('payoff', 'spring'),
};
export const REVEAL_AT = t.payoff;
// the cold open: the finished spring, glowing (the payoff picture), under line 1
export const COLD_OPEN = coldOpen(vo, t.spring + 0.5);

// honest motion: one constant slow-down, chosen from the voice so the three turns finish as the payoff line starts, then
// rounded to two figures (the label shows the rounded factor, and playback uses it)
const T0 = t.send + 0.35;
const sig2 = (x: number) => { const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
const SLOW = sig2(((t.payoff - T0) * 1e9) / D.tEnd);          // reel seconds per simulated second
const NS_PER_S = 1e9 / SLOW;
const simNs = (s: number) => Math.max(0, Math.min(D.tEnd, (s - T0) * NS_PER_S));
if (Math.abs(D.tEnd / NS_PER_S - (t.payoff - T0)) > 1.5) throw new Error('slow-down: the turns would miss the payoff line by over 1.5 s');

const ROWS = D.rows as number[][];
const L = D.labels;
const pos = (r: number[]): V3 => [r[0], r[1], r[2]];
const along = (p: V3, d: number[], k: number): V3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

// the camera: three-quarter side view; straight down the field on "circle" (a narrow lens, so the turns overlay as one
// circle); square to the side on "along" (the drift); back to three-quarter for the payoff
const SIDE = { az: 0.45, el: 0.34, fov: 28, framing: 6.5 };
const camFn = (s: number): Cam => {
  const a = move(s, t.circle - 0.1, 1.3), b = move(s, t.along - 0.1, 1.3), c = move(s, t.payoff, 1.3);
  const az = lerp(lerp(lerp(SIDE.az, -Math.PI / 2, a), 0.0, b), SIDE.az, c) + 0.006 * s;
  const el = lerp(lerp(lerp(SIDE.el, 0.0, a), 0.08, b), SIDE.el, c);
  const fov = lerp(lerp(lerp(SIDE.fov, 9, a), SIDE.fov, b), SIDE.fov, c);
  const framing = lerp(lerp(lerp(SIDE.framing, 4.1, a), SIDE.framing, b), SIDE.framing, c);
  return orbitCam({ az, el, fov, framing, target: [0, lerp(lerp(0.3, 0.12, a), 0.3, b), 0] }); };

const SFX: Sfx[] = [{ at: T0, kind: 'whoosh', volume: 0.2 }, { at: t.circleW, kind: 'pop', volume: 0.25 }, { at: t.payoff, kind: 'chime', volume: 0.3 }];

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number; top?: number }> = ({ side, name, children, opacity, top = 600 }) =>
  <div style={{ position: 'absolute', top, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 54, fontWeight: 800, letterSpacing: -1.2, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Pin: React.FC<{ at: [number, number]; color: string; size?: number; opacity: number; children: React.ReactNode }> = ({ at, color, size = 42, opacity, children }) =>
  <div style={{ position: 'absolute', left: at[0] - 200, width: 400, top: at[1] - size * 0.62, textAlign: 'center', fontFamily: FONT, fontSize: size,
    fontWeight: 800, color, opacity, textShadow: '0 2px 14px rgba(3,6,16,0.95), 0 0 4px rgba(3,6,16,0.9)' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const cam = camAt(P, camFn, s);
  const ns = simNs(s);
  const row = sampleAt(ROWS, D.hz, ns, D.tEnd);
  const p = pos(row);
  const n = Math.min(ROWS.length - 1, Math.floor(ns * D.hz + 1e-9));
  const trail: V3[] = [...ROWS.slice(0, n + 1).map(pos), p];
  const done = enter(s, t.payoff, 0.6);
  const trailCol = done > 0.5 ? C.amber : C.blueL;

  // the two arrows at the electron: velocity (blue) and the push (amber), at right angles
  const arrows = enter(s, t.push, 0.35) * exit(s, t.circle, 0.35);
  const vTip = along(p, row.slice(3, 6), 1.25), fTip = along(p, row.slice(6, 9), 1.25);
  // down the field: the radius, from the axis to the electron
  const radius = enter(s, t.circle + 0.9, 0.35) * exit(s, t.along + 0.2, 0.35);
  const axisPt: V3 = [p[0], 0, 0];
  // along the field: one turn's drift, between two points a turn apart
  const pitch = enter(s, t.drifts - 0.2, 0.35) * exit(s, t.payoff + 0.4, 0.35);
  const P1 = pos(ROWS[D.rows.length - 1 - 48]), P2 = pos(ROWS[D.rows.length - 1]);
  const lift = 0.35;
  const b1: V3 = [P1[0], P1[1] + lift, P1[2]], b2: V3 = [P2[0], P2[1] + lift, P2[2]];

  const fieldOn = enter(s, 0.2, 0.5) * (1 - enter(s, t.circle, 0.5) + enter(s, t.along + 0.4, 0.5));
  const timeOn = enter(s, T0 - 0.3, 0.3) * exit(s, t.payoff + 1.2, 0.4);
  const speedOn = enter(s, T0 - 0.3, 0.3);
  const speedHot = enter(s, t.two - 0.1, 0.3) * exit(s, t.circle, 0.4);

  return (
    <AbsoluteFill>
      <Halo x={540} y={840} r={540} color={C.amber} opacity={0.8 * done} />
      <Stage3D P={P} cam={camFn}>
        {/* the field: wide arrows along +x, below and behind the path */}
        <Arrow3D from={[-3.9, -1.7]} to={[3.9, -1.7]} width={26} depth={14} color={C.violetL} opacity={0.55 * fieldOn} />
        <Arrow3D from={[-3.9, 0]} to={[3.9, 0]} width={26} depth={14} z={-2.1} color={C.violetL} opacity={0.4 * fieldOn} />
        {trail.length > 1 && <Tube path={trail} r={10} color={trailCol} />}
        <Ball at={p} r={26} color={C.blueL} />
        {arrows > 0 && <>
          <Tube path={[p, vTip]} r={9} color={C.blueL} opacity={arrows} /><Ball at={vTip} r={17} color={C.blueL} opacity={arrows} />
          <Tube path={[p, fTip]} r={9} color={C.amber} opacity={arrows} /><Ball at={fTip} r={17} color={C.amber} opacity={arrows} />
        </>}
        {radius > 0 && <Tube path={[axisPt, p]} r={8} color={C.amber} opacity={radius} />}
        {radius > 0 && <Ball at={axisPt} r={14} color={C.text} opacity={radius} />}
        {pitch > 0 && <Tube path={[b1, b2]} r={9} color={C.amber} opacity={pitch} />}
        {pitch > 0 && <Ball at={b1} r={15} color={C.amber} opacity={pitch} />}
        {pitch > 0 && <Ball at={b2} r={15} color={C.amber} opacity={pitch} />}
      </Stage3D>
      <Readout side="left" name="speed" opacity={speedOn}>
        <span style={{ color: speedHot > 0.5 ? C.amber : C.text }}>{Math.round(row[9]).toLocaleString('en-US')} km/s</span>
      </Readout>
      <Readout side="left" name="along the field" top={730} opacity={enter(s, t.drifts - 0.2, 0.3) * exit(s, t.payoff + 0.3, 0.4)}>
        <span style={{ color: C.amber }}>{L.drift}</span>
      </Readout>
      <Readout side="right" name="time" opacity={timeOn}>
        {ns.toFixed(1)} ns
        <div style={{ fontSize: 28, fontWeight: 700, color: C.textSoft, letterSpacing: 0 }}>slowed {Math.round(SLOW / 1e6)} million ×</div>
      </Readout>
      <Pin at={project(cam, [2.4, -2.2, 0])} color={C.violetL} size={36} opacity={fieldOn}>{L.B}</Pin>
      <Pin at={project(cam, along(vTip, row.slice(3, 6), 0.35))} color={C.blueL} opacity={arrows}>{L.v}</Pin>
      <Pin at={project(cam, along(fTip, row.slice(6, 9), 0.35))} color={C.amber} opacity={arrows}>{L.F}</Pin>
      <Pin at={project(cam, along(along(p, row.slice(3, 6), 0.42), row.slice(6, 9), 0.42))} color={C.text} size={34}
        opacity={enter(s, t.sideways, 0.3) * exit(s, t.circle, 0.35)}>{L.right}</Pin>
      <Pin at={project(cam, [axisPt[0], -1.65, 0])} color={C.amber} size={40} opacity={radius}>{L.r}</Pin>
      <Pin at={project(cam, [(b1[0] + b2[0]) / 2, b1[1] + 0.55, b1[2]])} color={C.amber} size={40} opacity={pitch}>{L.pitch}</Pin>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
