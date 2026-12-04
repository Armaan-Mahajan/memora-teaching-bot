// projectile-45: "Which angle throws farthest?" Five throws at one speed, simulated with no air; pairs of angles that add up
// to ninety land together; the range formula's sine peaks at forty-five. Positions and labels come from data.json (compute.py
// simulates and checks them); beats come from the voice. The flights play at real speed (SpeedTag says so).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow, C, Dot, FONT, GlowDefs, Label, Path, SpeedTag, TeachShell, Tex, beats, enter, exit, plane, sampleAt } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(90, 1180, 20);                // 1 m = 22 px, both ways: the 45° throw lands near the right edge
const Q = plane(120, 1180, 90);               // the range-vs-angle plot
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  fact: B.line('fact'), five: B.line('five'), fly: B.line('fly'), far: B.line('far'), farthest: B.word('far', 'farthest'),
  pairs: B.line('pairs'), thirty: B.word('pairs', 'thirty'), sum: B.line('sum'), range: B.line('range'),
  peak: B.line('peak'), ninety: B.word('peak', 'ninety'), close: B.line('close'),
};
export const REVEAL_AT = t.close;
// the flights play at real speed from the start of "fly"; the slowest lands after 3.94 s and must be down before "pairs"
const LAST = Math.max(...D.throws.map(x => x.t));
const timing = () => {
  if (t.fly + LAST + 0.1 > t.pairs) throw new Error(`projectile-45: the longest flight (${LAST.toFixed(2)} s, real speed) does not fit between "fly" and "pairs" (${(t.pairs - t.fly).toFixed(2)} s). Rewrite the lines around the flights.`);
};
const COL: Record<number, string> = { 15: C.blueL, 30: C.violetL, 45: C.amber, 60: C.violetL, 75: C.blueL };
const pt = (a: number[]) => a as [number, number];
const pathTo = (rows: number[][], sec: number, end: number) => {                // the trail so far, ending at the ball
  const k = sampleAt(rows, D.hz, sec, end), n = Math.min(rows.length - 1, Math.floor(sec * D.hz) + 1);
  return sec >= end ? rows : [...rows.slice(0, Math.max(1, n)), k]; };

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps; timing();
  const fl = s - t.fly;                                              // seconds since release (real speed)
  const planeIn = enter(s, 0.1, 0.6);
  const flightsOut = 1 - enter(s, t.range + 0.2, 0.5);               // the flights give way to the plot
  const plotIn = enter(s, t.range + 0.5, 0.7);
  const ghost = enter(s, t.fact + 0.3, 0.9) * (1 - enter(s, t.five + 0.3, 0.4));
  const ghostRows = (D.throws.find(x => x.deg === 45)!).samples;
  const peakOn = enter(s, t.ninety, 0.4), bestOn = enter(s, t.close, 0.4);
  const end45 = (D.throws.find(x => x.deg === 45)!).samples.slice(-1)[0];
  const pairsDone = enter(s, t.sum, 0.4);
  return <TeachShell vo={vo} title="Which angle throws *farthest*?" reveal={{ at: REVEAL_AT, text: 'On level ground, *45°* is best' }} endAt={END_AT}>
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        {/* the field */}
        <g opacity={planeIn * flightsOut}><Path P={P} pts={D.ground} color={C.faint} width={5} reveal={planeIn} /></g>
        {/* line 1: the answer first, as a ghost path */}
        <g opacity={ghost}><Path P={P} pts={ghostRows} color={C.amber} width={5} dashed reveal={enter(s, t.fact + 0.3, 1.2)} /></g>
        {/* the five launches */}
        {D.throws.map(x => <Arrow key={'a' + x.deg} P={P} to={pt((D.launch as Record<string, number[]>)[String(x.deg)])} color={COL[x.deg]} width={7}
          opacity={enter(s, t.five + 0.12 * D.angles.indexOf(x.deg), 0.35) * flightsOut * (1 - enter(s, t.fly, 0.2) * 0.4)} />)}
        {/* flights at real speed: trail + ball */}
        {D.throws.map(x => { const on = s >= t.fly; const sec = Math.max(0, fl);
          return <g key={'f' + x.deg} opacity={flightsOut}>
            <Path P={P} pts={on ? pathTo(x.samples, sec, x.t) : x.samples.slice(0, 1)} color={COL[x.deg]} width={x.deg === 45 ? 7 : 5} opacity={on ? 1 : 0} />
            <Dot P={P} at={pt(on ? sampleAt(x.samples, D.hz, sec, x.t) : x.samples[0])} color={COL[x.deg]} r={x.deg === 45 ? 13 : 11} opacity={enter(s, t.fly - 0.1, 0.15)} />
          </g>; })}
      </svg>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        {D.throws.map(x => <Label key={'l' + x.deg} P={P} at={pt((D.launchLabel as Record<string, number[]>)[String(x.deg)])} dx={0} dy={11} size={32}
          color={COL[x.deg]} opacity={enter(s, t.five + 0.12 * D.angles.indexOf(x.deg) + 0.2, 0.3) * flightsOut * (x.deg === 45 ? 1 : 1)}>{D.labels.deg[String(x.deg)]}</Label>)}
        {/* landing labels: forty-five alone, then the pairs */}
        <Label P={P} at={pt(end45)} dx={0} dy={-34} size={40} color={C.amber} opacity={enter(s, t.farthest, 0.3) * flightsOut}>{D.labels.range['45']}</Label>
        <Label P={P} at={pt(D.throws[0].samples.slice(-1)[0])} dx={0} dy={56} size={38} color={C.blueL} opacity={enter(s, t.pairs + 0.1, 0.3) * flightsOut}>{D.labels.range['15']}</Label>
        <Label P={P} at={pt(D.throws[1].samples.slice(-1)[0])} dx={0} dy={56} size={38} color={C.violetL} opacity={enter(s, t.thirty, 0.3) * flightsOut}>{D.labels.range['30']}</Label>
      </svg>
      {/* landing marks */}
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        {D.throws.map(x => <Dot key={'d' + x.deg} P={P} at={pt(x.samples.slice(-1)[0])} color={COL[x.deg]} r={9}
          opacity={(fl >= x.t ? 1 : 0) * flightsOut} />)}
      </svg>
      <SpeedTag slow={1} x={1000} y={456} opacity={enter(s, t.fly - 0.1, 0.3) * flightsOut * (1 - enter(s, t.far, 0.3))} />
      <div style={{ position: 'absolute', left: 90, top: 1198, fontFamily: FONT, fontSize: 32, fontWeight: 700, color: C.muted, opacity: enter(s, t.five, 0.3) * flightsOut }}>{`every throw: ${D.labels.speed}`}</div>
      <div style={{ position: 'absolute', left: 90, top: 470, fontFamily: FONT, fontSize: 36, fontWeight: 700, color: C.amber, opacity: ghost }}>{D.labels.noAir}</div>
      {/* the pairs */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1262, textAlign: 'center', fontFamily: FONT, fontSize: 44, fontWeight: 800, opacity: pairsDone * flightsOut }}>
        <span style={{ color: C.blueL }}>{D.labels.pair1}</span><span style={{ color: C.faint }}>{'          '}</span><span style={{ color: C.violetL }}>{D.labels.pair2}</span></div>
      {/* the range formula and its plot */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 520, textAlign: 'center', opacity: enter(s, t.range + 0.3, 0.5), transform: 'translateY(-50%)' }}>
        <Tex tex={String.raw`R=\dfrac{v^{2}\,\sin 2\theta}{g}`} color={C.text} size={76} /></div>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <g opacity={plotIn}>
          <line x1={Q.x(0)} y1={Q.y(0)} x2={Q.x(D.plot.x + 0.2)} y2={Q.y(0)} stroke={C.gridAxis} strokeWidth={3} />
          <line x1={Q.x(0)} y1={Q.y(0)} x2={Q.x(0)} y2={Q.y(D.plot.y + 0.3)} stroke={C.gridAxis} strokeWidth={3} />
          <line x1={Q.x(D.plot.x / 2)} y1={Q.y(0)} x2={Q.x(D.plot.x / 2)} y2={Q.y(D.plot.y)} stroke={C.faint} strokeWidth={3} strokeDasharray="4 14" opacity={peakOn} />
          <Path P={Q} pts={D.plot.curve} color={C.textSoft} width={6} reveal={enter(s, t.range + 0.6, 1.2)} />
          {D.angles.map(a => <Dot key={a} P={Q} at={pt((D.plot.marks as Record<string, number[]>)[String(a)])} color={COL[a]} r={a === 45 ? 15 : 11} opacity={enter(s, t.range + 1.6, 0.4) * (a === 45 ? 1 - 0 * peakOn : 1)} />)}
        </g>
        {['0', '45', '90'].map(k => <Label key={k} P={Q} at={pt((D.plot.tick as Record<string, number[]>)[k])} dy={50} size={34} color={C.muted} opacity={plotIn}>{(D.labels.ticks as Record<string, string>)[k]}</Label>)}
        <Label P={Q} at={pt(D.plot.peak)} dy={-44} size={40} color={C.amber} opacity={peakOn * (1 - bestOn)}>{D.labels.peak}</Label>
        <Label P={Q} at={pt(D.plot.peak)} dy={-44} size={44} color={C.amber} opacity={bestOn}>{D.labels.best}</Label>
      </svg>
      <div style={{ position: 'absolute', left: 120, top: 1262, fontFamily: FONT, fontSize: 32, fontWeight: 700, color: C.muted, opacity: plotIn }}>{`${D.labels.axis} (m) against angle`}</div>
    </AbsoluteFill>
  </TeachShell>; };
