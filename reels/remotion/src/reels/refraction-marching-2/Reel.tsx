// refraction-marching-2: "Slowing down makes light turn". A marching row meets mud at an angle; the end that gets
// there first slows first, so the row swings round. Then the same picture as light: each crest is a row.
// Cold open: the payoff picture, a beam of crests bending at the edge. Every position comes from data.json (compute.py:
// the marchers' paths, checked against Huygens); the march plays at one constant rate set from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arc, Ball, C, GlowDefs, Halo, SERIF, Solid, Stage3D, TeachShell, Tex, Tube, beats, coldOpen, enter, exit, plane, sampleAt, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const TOP_Y = 3.75;                         // crests stop under the title block (plane y; px 550)
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 925, 100);             // the edge (y = 0) at px 925; the march spans x −3.8…1.2, y −3.7…4.0
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const L = D.labels;
const PATHS = D.paths as number[][][];
const t = {
  mud: B.line('mud'), ask: B.line('ask'), left: B.line('left'), slows: B.word('left', 'slows'), right: B.line('right'),
  swing: B.line('swing'), angles: B.line('angles'), now: B.word('angles', 'now'), sine: B.line('sine'), get: B.word('sine', 'get'),
  light: B.line('light'), crest: B.word('light', 'crest'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.light;
export const MOMENT = { at: t.payoff + 0.35, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 0.35)) };
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.1);

// one constant rate for the whole march (model time per second): the left end lands on "left", the right end on "swing"
const RATE = (D.lastHit - D.firstHit) / ((t.swing + 0.5) - (t.left + 0.25));
const S0 = t.left + 0.25 - D.firstHit / RATE;
const tauAt = (s: number) => Math.min(D.tauDone, Math.max(0, (s - S0) * RATE));
const at = (i: number, tau: number): Pt => sampleAt(PATHS[i], D.hz, tau - D.t0) as Pt;
const px = ([x, y]: Pt) => `${P.x(x).toFixed(1)},${P.y(y).toFixed(1)}`;
const BALLS = Array.from({ length: Math.floor((D.M - 1) / D.every) + 1 }, (_, k) => k * D.every);

/** a crest / row at model time tau, split at the edge: the road part in blue, the mud part in amber */
const Row: React.FC<{ tau: number; width: number; opacity: number }> = ({ tau, width, opacity }) => {
  const pts = Array.from({ length: D.M }, (_, i) => at(i, tau));
  const road = pts.filter(p => p[1] >= 0), mud = pts.filter(p => p[1] <= 0);
  // the two parts meet on the edge: join the last mud point to the first road point there
  const join = road.length && mud.length ? [mud[mud.length - 1], road[0]] : [];
  return <g opacity={opacity} filter="url(#glowSoft)">
    {mud.length > 1 && <polyline points={[...mud, ...(join.length ? [join[1]] : [])].map(px).join(' ')} fill="none" stroke={C.amber} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
    {road.length > 1 && <polyline points={road.map(px).join(' ')} fill="none" stroke={C.blueL} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
  </g>; };

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const mk = useMoment(MOMENT, END_AT), flat = 1 - mk;
  const tau = tauAt(s);
  const rowIn = enter(s, t.mud, 0.5);
  const wave = enter(s, t.light, 0.6);
  const march = rowIn * (1 - wave);
  const anglesOn = enter(s, t.angles, 0.4) * (1 - enter(s, t.light, 0.4));
  const outOn = enter(s, t.now, 0.35);
  const sineOn = [enter(s, t.sine, 0.35), enter(s, t.get, 0.35)];
  const payoff = enter(s, t.payoff, 0.6);
  // crests one model-time unit apart, drifting forward (a loop with period one unit: crest k takes crest k+1's place)
  const drift = ((s * 0.7) % 1 + 1) % 1;
  const crests = Array.from({ length: Math.floor(D.t1 - D.t0) }, (_, k) => D.t0 + 0.05 + drift + k).filter(x => x <= D.t1 - 0.05);
  const [ex] = D.entryMid; const E = plane(P.x(ex), P.y(0), P.unit);
  const roadLbl = (s < t.light ? [L.road, L.roadV] : [L.air, L.airV]), mudLbl = (s < t.light ? [L.mud, L.mudV] : [L.glass, L.glassV]);
  const lblOn = rowIn * (1 - anglesOn) * flat;
  return (
    <AbsoluteFill>
      <Halo x={P.cx} y={P.cy} r={600} color={C.amber} opacity={0.6 * payoff * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        <Solid pts={[[-5.8, -4.15], [5.8, -4.15], [5.8, 0], [-5.8, 0]]} color={C.violet} depth={60} z={-0.5} opacity={enter(s, 0.05, 0.4) > 0 ? 1 : 0} />
        {march > 0.02 && BALLS.map(i => { const p = at(i, tau);
          return <Ball key={i} at={[p[0], p[1], 0.35]} r={30} color={p[1] < 0 ? C.amber : C.blueL} />; })}
        {wave > 0.02 && crests.map((c, k) => { const pts = Array.from({ length: D.M }, (_, i) => at(i, c));
          const road = pts.filter(p => p[1] >= 0 && p[1] < TOP_Y), mud = pts.filter(p => p[1] <= 0 && p[1] > -2.55);
          const edge = road.length && mud.length ? [road[0]] : [];
          return <React.Fragment key={k}>
            {mud.length + edge.length > 1 && <Tube path={[...mud, ...edge].map(p => [p[0], p[1], 0.3] as [number, number, number])} r={7} color={C.amber} opacity={wave} />}
            {road.length > 1 && <Tube path={road.map(p => [p[0], p[1], 0.3] as [number, number, number])} r={7} color={C.blueL} opacity={wave} />}
          </React.Fragment>; })}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {/* each ball marcher's own path so far: straight on the road, turned in the mud */}
        <g opacity={0.55 * march}>
          {BALLS.map(i => { const n = Math.round((tau - D.t0) * D.hz) + 1, from = Math.round(-D.t0 * D.hz);
            const pts = (PATHS[i].slice(from, Math.max(from + 1, n)) as Pt[]);
            return <g key={i}>
              <polyline points={pts.filter(p => p[1] >= 0).map(px).join(' ')} fill="none" stroke={C.blueL} strokeWidth={5} />
              <polyline points={pts.filter(p => p[1] <= 0.001).map(px).join(' ')} fill="none" stroke={C.amber} strokeWidth={5} /></g>; })}
        </g>
        {/* the row itself */}
        <Row tau={tau} width={14} opacity={march} />
        {/* the angles at the middle marcher's crossing: measured from straight (the dashed line) */}
        <g opacity={anglesOn}>
          <line x1={E.cx} y1={E.y(1.7)} x2={E.cx} y2={E.y(-2.6)} stroke={C.text} strokeWidth={5} strokeDasharray="14 14" />
          <Arc P={E} rad={1.5} a0={D.arcIn[0]} a1={D.arcIn[1]} color={C.blueL} />
          <Arc P={E} rad={1.8} a0={D.arcOut[0]} a1={D.arcOut[1]} color={C.amber} opacity={outOn} />
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        <div style={{ position: 'absolute', left: E.x(-1.55) - 140, top: E.y(1.75) - 40, width: 140, textAlign: 'right', fontSize: 56, fontWeight: 800,
          color: C.blueL, opacity: anglesOn }}>{L.in}</div>
        <div style={{ position: 'absolute', left: E.x(-0.2) - 200, width: 200, textAlign: 'right', top: E.y(-1.75), fontSize: 56, fontWeight: 800, color: C.amber,
          opacity: anglesOn * outOn }}>{L.out}</div>
        <div style={{ position: 'absolute', right: 70, top: 560, textAlign: 'right', opacity: lblOn }}>
          <div style={{ fontFamily: SERIF, fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{roadLbl[0]}</div>
          <div style={{ fontSize: 50, fontWeight: 800, color: C.blueL }}>{roadLbl[1]}</div></div>
        <div style={{ position: 'absolute', right: 70, top: P.y(-2.75), textAlign: 'right', opacity: lblOn }}>
          <div style={{ fontFamily: SERIF, fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{mudLbl[0]}</div>
          <div style={{ fontSize: 50, fontWeight: 800, color: C.amber }}>{mudLbl[1]}</div></div>
        <div style={{ position: 'absolute', right: 60, top: 540, textAlign: 'right', opacity: enter(s, t.sine, 0.35) * (1 - enter(s, t.light, 0.4)) }}>
          <div style={{ opacity: sineOn[0] }}><Tex tex={L.sine[0]} color={C.blueL} size={50} /></div>
          <div style={{ opacity: sineOn[1], marginTop: 10 }}><Tex tex={L.sine[1]} color={C.amber} size={50} /></div></div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: S0 + D.firstHit / RATE, kind: 'tick', volume: 0.25 }, { at: S0 + D.lastHit / RATE, kind: 'tick', volume: 0.25 },
      { at: t.light, kind: 'whoosh', volume: 0.16 }, { at: t.get + 0.3, kind: 'chime', volume: 0.22 }]}>
    <Scene />
  </TeachShell>;
