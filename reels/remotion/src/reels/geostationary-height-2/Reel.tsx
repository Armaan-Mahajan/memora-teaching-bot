// geostationary-height-2: a satellite that hangs over one spot because its lap takes exactly one turn of the Earth.
// A 3D topic: orbit camera, no MOMENT. Radii, lap times and the fall come from data.json (compute.py); beats from the voice.
// Distances are to scale (1 unit = Earth's radius); the satellite is drawn far too big. Time runs at one constant,
// labelled rate per sequence.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, SERIF, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project, sampleAt } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 75);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;
const t = {
  guess: B.line('guess'), parked: B.word('guess', 'parked'), fall: B.line('fall'), drops: B.word('fall', 'speed'), orbit: B.line('orbit'),
  low: B.line('low'), ninety: B.word('low', 'ninety'), outruns: B.word('low', 'outruns'), high: B.line('high'), match: B.line('match'),
  one: B.word('match', 'one'), payoff: B.line('payoff'), still: B.word('payoff', 'still'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.still + 0.3);

const TAU = 2 * Math.PI, R = D.geo.r;
const L = D.labels;
const at = (r: number, a: number, y = 0): V3 => [r * Math.cos(a), y, -r * Math.sin(a)];
// simulated hours since each sequence began (one constant rate each)
const LOW_AT = t.low - 0.1, HIGH_AT = t.high - 0.1;
const FALL_H = Math.max(0, Math.min(D.fall.hours, 1e9));
const hours = (s: number) => s < t.drops ? 0 : s < LOW_AT ? (s - t.drops) * D.rates.fall : s < HIGH_AT ? (s - LOW_AT) * D.rates.low : (s - HIGH_AT) * D.rates.high;
const seqStart = (s: number) => s < LOW_AT ? 0 : s < HIGH_AT ? -1.9 : -2.2;      // where each sequence starts (radians): a framing choice
const ground = (s: number) => seqStart(s) + (TAU * hours(s)) / D.day;
const lapAngle = (s: number, lap: number) => seqStart(s) + (TAU * hours(s)) / lap;

// the camera: wide on Earth and satellite, in close for the low orbit, then up and out for the whole ring
const camFn = (s: number): Cam => {
  const near = move(s, t.low - 0.5, 0.9) * (1 - move(s, t.high - 0.4, 1.0)), out = Math.max(move(s, t.orbit, 1.0), 0);
  const wide = orbitCam({ az: 0.12 + 0.01 * s, el: lerp(0.3, 0.82, out), fov: 30, framing: lerp(8.6, 13.6, out), target: [lerp(3.15, 0, out), lerp(0.75, 1.1, out), 0] });
  const close = orbitCam({ az: 0.05 + 0.01 * s, el: 0.5, fov: 30, framing: 3.0, target: [0, 0.27, 0] });
  const k = near, l = (a: number, b: number) => lerp(a, b, k);
  const dist = Math.exp(l(Math.log(wide.dist), Math.log(close.dist)));
  return { fov: 30, az: l(wide.az, close.az), el: l(wide.el, close.el), dist, target: [l(wide.target[0], close.target[0]), l(wide.target[1], close.target[1]), 0] }; };

const ringAt = (r: number): V3[] => (D.ring as V3[]).map(p => [p[0] * r, 0, p[2] * r]);
/** the angle turned so far, as a flat sheet from radius r0 to r1 */
const sweep = (r0: number, r1: number, a0: number, a1: number): V3[][] => {
  const n = 60; return Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n; return [at(r0, a), at(r1, a)]; }); };

/** a satellite: a ball and two panels along its track's radius-and-north plane; `u` = size in Earth radii */
const Sat: React.FC<{ r: number; a: number; u: number; color: string; opacity?: number }> = ({ r, a, u, color, opacity = 1 }) => {
  const wing = (g: number): V3[][] => [0.35, 1.5].map(q => [-0.32, 0.32].map(e => { const p = at(r + e * u, a); return [p[0], g * q * u, p[2]] as V3; }));
  return <><Ball at={at(r, a)} r={0.42 * u * P.unit} color={color} opacity={opacity} />
    {[1, -1].map(g => <Surface key={g} grid={wing(g)} color={C.text} opacity={opacity} />)}</>; };

const Pin: React.FC<{ p: [number, number]; dx?: number; dy?: number; color?: string; size?: number; o: number; children: React.ReactNode }> = ({ p, dx = 0, dy = 0, color = C.text, size = 40, o, children }) =>
  <div style={{ position: 'absolute', left: Math.max(60, Math.min(700, p[0] + dx - 160)), width: 320, top: p[1] + dy, textAlign: 'center', fontFamily: FONT, fontSize: size, fontWeight: 800,
    color, opacity: o, textShadow: '0 2px 14px rgba(3,6,16,0.95)', whiteSpace: 'nowrap' }}>{children}</div>;
const Read: React.FC<{ side: 'left' | 'right'; name: string; color?: string; o: number; children: React.ReactNode }> = ({ side, name, color = C.text, o, children }) =>
  <div style={{ position: 'absolute', top: 536, [side]: 64, textAlign: side, opacity: o }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 3, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 50, fontWeight: 800, letterSpacing: -1, color, lineHeight: 1.1 }}>{children}</div></div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const cam = camAt(P, camFn, s);
  const px = (p: V3) => project(cam, p);
  const g = ground(s), a0 = seqStart(s);
  const globe = (D.globe as V3[][]).map(row => row.map(([x, y, z]) => [x * Math.cos(g) + z * Math.sin(g), y, -x * Math.sin(g) + z * Math.cos(g)] as V3));
  const falling = s >= t.fall && s < t.orbit;
  const lowOn = enter(s, LOW_AT, 0.4) * (1 - enter(s, HIGH_AT - 0.1, 0.3));
  const highOn = enter(s, HIGH_AT + 0.1, 0.4);
  const matchOn = enter(s, t.match, 0.4), midsOn = highOn * (1 - matchOn);
  const wideOn = s < LOW_AT ? 1 - enter(s, LOW_AT - 0.35, 0.3) : highOn;
  const pay = enter(s, t.payoff, 0.4);
  // the satellite: held above its spot, then stopped and dropped, then circling
  const fr = falling ? sampleAt(D.fall.rows, D.fall.perHour, hours(s), FALL_H)[0] : R;
  const ga = s < t.orbit ? 0 : lapAngle(s, D.geo.hours);
  const down = falling && hours(s) >= FALL_H;
  const back = s < t.orbit ? 1 : enter(s, t.orbit, 0.3);
  const satPx = px(at(fr, ga)), spot = at(1.02, g);
  const lowA = lapAngle(s, D.low.hours);
  const turned = Math.min(TAU, ga - a0);
  const beamOn = s < t.fall ? enter(s, 0, 0.1) : matchOn;
  const rate = s < t.drops ? null : s < LOW_AT ? L.rates.fall : s < HIGH_AT ? L.rates.low : L.rates.high;

  return <AbsoluteFill>
    <Stage3D P={P} cam={camFn}>
      <Surface grid={globe} colors={D.globeColors} />
      {/* the spot on the equator, and the beam from the satellite down to it */}
      <Ball at={spot} r={lerp(13, 4.5, lowOn)} color={C.amber} glow />
      {beamOn > 0 && <Tube path={[spot, at((1 + R) / 2, g), at(R, g)]} r={5} color={C.amber} opacity={0.9 * beamOn} />}
      {/* the fall */}
      {falling && fr < R - 0.05 && <Tube path={[at(R, 0), at((R + fr) / 2, 0), at(fr, 0)]} r={7} color={C.red} />}
      {/* the geostationary ring, and the angle turned */}
      {s >= t.orbit && <Tube path={ringAt(R)} r={4} color={C.amber} opacity={0.7 * back * wideOn} />}
      {s >= t.orbit && turned > 0.02 && wideOn > 0 && <Surface grid={sweep(1.02, R, a0, a0 + turned)} color={C.blue} opacity={0.42 * back * wideOn} />}
      {wideOn > 0 && <Sat r={fr} a={ga} u={0.55} color={falling && s >= t.drops ? C.red : C.amber} opacity={wideOn * back} />}
      {/* the low orbit */}
      {lowOn > 0 && <>
        <Tube path={ringAt(D.low.r)} r={0.9} color={C.violetL} opacity={lowOn} />
        <Surface grid={sweep(1.01, D.low.r + 0.1, g, lowA)} color={C.violetL} opacity={0.75 * lowOn} />
        <Sat r={D.low.r + 0.02} a={lowA} u={0.13} color={C.violetL} opacity={lowOn} /></>}
      {/* two orbits in between: each lap longer than the last */}
      {midsOn > 0 && D.mids.map((o, i) => <React.Fragment key={i}>
        <Tube path={ringAt(o.r)} r={4} color={C.violetL} opacity={0.8 * midsOn} />
        <Sat r={o.r} a={lapAngle(s, o.hours)} u={0.4} color={C.violetL} opacity={midsOn} /></React.Fragment>)}
    </Stage3D>
    <Read side="left" name="speed gone" color={C.red} o={(falling ? enter(s, t.fall, 0.3) : 0)}>{down ? `down in ${D.fall.label}` : 'falling'}</Read>
    <Read side="left" name="height" color={C.violetL} o={lowOn}>{D.low.height}</Read>
    <Read side="right" name="one lap" color={C.violetL} o={lowOn * enter(s, t.ninety, 0.3)}>{D.low.lap}</Read>
    <Read side="left" name="height" color={C.amber} o={matchOn}>{D.geo.height}</Read>
    <Read side="right" name="lap = Earth's turn" color={C.amber} o={enter(s, t.one, 0.3)}>{D.geo.lap}</Read>
    {midsOn > 0 && [...D.mids, D.geo].map((o, i) => <Pin key={i} p={px(at(o.r, -Math.PI / 2 + 0.02))} dy={-52} size={34} color={i === D.mids.length ? C.amber : C.violetL} o={midsOn}>{o.lap}</Pin>)}
    <Pin p={satPx} dy={-180} color={C.red} size={52} o={enter(s, t.parked, 0.2) * (1 - enter(s, t.fall, 0.2)) * (s < t.fall + 0.3 ? 1 : 0)}>parked?</Pin>
    <Pin p={px(at(4.3, ga - 0.65))} dy={-30} color={C.amber} size={50} o={pay}>{L.speed}</Pin>
    <div style={{ position: 'absolute', left: 64, top: 1268, fontFamily: FONT, fontSize: 30, fontWeight: 600, color: C.muted, opacity: rate ? exit(s, END_AT, 0.4) : 0 }}>{rate}</div>
    <div style={{ position: 'absolute', right: 64, textAlign: 'right', lineHeight: 1.1, top: 1240, fontFamily: FONT, fontSize: 30, fontWeight: 600, color: C.muted, opacity: Math.max(matchOn, s < t.orbit ? 1 : 0) }}>distances<br />to scale</div>
  </AbsoluteFill>; };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.drops, kind: 'whoosh', volume: 0.18 }, { at: t.low, kind: 'whoosh', volume: 0.14 }, { at: t.one, kind: 'pop' }, { at: t.still, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
