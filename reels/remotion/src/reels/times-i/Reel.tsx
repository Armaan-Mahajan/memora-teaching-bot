// times-i — "Why does i × i = −1?": multiplying by i is a quarter turn.
// Every coordinate and label comes from data.json (written and checked by compute.py); every timing comes from the
// voiceover via beats(). Nothing here is a hand-typed number except layout (where the plane sits on the frame).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arc, Arrow, C, Dot, GlowDefs, Grid, Label, TeachShell, Tex, beats, enter, lerp, move, plane, exit } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 865, 100);
const PI = Math.PI;
export const END_AT = B.end + 1.4;          // end card starts 1.4 s after the last word
export const DURATION = END_AT + 2.8;       // and holds for 2.8 s

// When things happen, all from the voice
const t = {
  flip: B.word('flip', 'flips'), half: B.word('half', 'half'), ask: B.line('ask'),
  quarter: B.word('quarter', 'quarter'), up: B.word('up', 'three', 2), again: B.word('again', 'another'),
  lands: B.word('lands', 'minus'), so: B.word('so', 'i'), any: B.line('any'), turns: B.word('any', 'turns'),
  result: B.word('any', 'minus'), close: B.line('close'),
};
export const REVEAL_AT = t.close;           // the title swaps to the answer as the last line starts
const three = D.three as [number, number];
// the half turn must finish before the question resets the dot, whatever the real voice's pace
const HALF_DUR = Math.min(1.2, t.ask - t.half - 0.1);
const r3 = Math.hypot(...three);

/** angle of the dot (radians) at time s, for the turning phases; null while it is sliding or hidden */
const dotAngle = (s: number): number => {
  if (s < t.half) return 0;
  if (s < t.ask + 0.4) return lerp(0, D.angles.half, move(s, t.half + 0.1, HALF_DUR));
  const q = D.angles.quarter;
  return lerp(0, q, move(s, t.quarter, 1.0)) + lerp(0, q, move(s, t.again, 1.0)); };

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  // number line first; the full plane (vertical axis + grid) arrives with the question
  const planeIn = enter(s, t.ask + 0.4, 0.9);
  // the dot: slides 3 → −3 on "flips", then is a point turning around the origin
  const sliding = s >= t.flip && s < t.half;
  const slide = move(s, t.flip, 0.9);
  const ang = dotAngle(s);
  const dot: [number, number] = sliding ? [lerp(three[0], D.flipped[0], slide), 0] : [r3 * Math.cos(ang), r3 * Math.sin(ang)];
  // short dip in opacity where the dot jumps back to 3 (start of "half turn", and again for the question)
  const dip = (at: number) => 1 - (enter(s, at - 0.15, 0.15) - enter(s, at + 0.05, 0.2));
  const dotOpacity = dip(t.half) * dip(t.ask + 0.4) * exit(s, t.any + 0.4, 0.4);
  // arcs: the half turn (shown, then cleared for the question), then the two quarter turns
  const halfArc = s >= t.half && s < t.ask + 0.4 ? ang : 0;
  const q1 = s >= t.quarter ? Math.min(ang, PI / 2) : 0, q2 = s >= t.again ? Math.max(0, ang - PI / 2) : 0;
  const arcsOut = exit(s, t.any + 0.4, 0.4);
  // the "any point" demo: 3 + i turned by a quarter
  const pAng = Math.atan2(D.p[1], D.p[0]), pr = Math.hypot(D.p[0], D.p[1]);
  const pTurn = lerp(0, D.angles.quarter, move(s, t.turns, 1.1));
  const pNow: [number, number] = [pr * Math.cos(pAng + pTurn), pr * Math.sin(pAng + pTurn)];
  const pIn = enter(s, t.any + 0.5, 0.4);
  const eq = enter(s, t.so, 0.35) * exit(s, t.any + 0.4, 0.4);

  return <TeachShell vo={vo} title="Why does *i × i* = *−1*?" reveal={{ at: REVEAL_AT, text: 'Multiplying by *i* = a _quarter turn_' }} endAt={END_AT}>
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        <Grid P={P} r={4} reveal={enter(s, 0.1, 0.7)} axes="x" opacity={0.35 + 0.65 * planeIn} />
        <Grid P={P} r={4} reveal={planeIn} axes="both" opacity={planeIn} />
        {/* number-line ticks, faded once the plane is up */}
        {[-3, -2, -1, 0, 1, 2, 3].map(n => <Label key={n} P={P} at={[n, 0]} dy={52} size={32} color={C.faint} opacity={enter(s, 0.3 + 0.05 * (n + 3), 0.3) * (1 - 0.75 * planeIn)}>{n < 0 ? `−${-n}` : n}</Label>)}
        <Arc P={P} rad={r3} a0={0} a1={halfArc} color={C.amber} />
        <Arc P={P} rad={r3} a0={0} a1={q1} color={C.amber} opacity={arcsOut} />
        <Arc P={P} rad={r3} a0={PI / 2} a1={PI / 2 + q2} color={C.violetL} opacity={arcsOut} />
        {s >= t.ask + 0.4 && s < t.quarter && <Arc P={P} rad={r3} a0={0} a1={PI / 2} color={C.faint} dashed opacity={enter(s, t.ask + 1.0, 0.4)} />}
        <Dot P={P} at={dot} color={C.blueL} opacity={dotOpacity} />
        {/* the any-point demo */}
        {s >= t.any && <>
          <Arrow P={P} to={D.p as [number, number]} color={C.faint} width={5} opacity={pIn * enter(s, t.turns, 0.3) * 0.8} />
          <Arc P={P} rad={pr} a0={pAng} a1={pAng + pTurn} color={C.amber} />
          <Arrow P={P} to={pNow} color={C.blueL} opacity={pIn} />
        </>}
      </svg>
      {/* labels, printed from data.json */}
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <Label P={P} at={three} dy={-36} opacity={enter(s, 0.6, 0.3) * (1 - enter(s, t.flip, 0.2))} color={C.blueL}>{D.labels.three}</Label>
        <Label P={P} at={D.flipped as [number, number]} dy={-36} opacity={enter(s, t.flip + 0.8, 0.3) * (1 - enter(s, t.half - 0.2, 0.2))} color={C.amber}>{D.labels.flipped}</Label>
        <Label P={P} at={D.up as [number, number]} dx={-62} dy={-20} opacity={enter(s, t.up, 0.3) * arcsOut} color={C.blueL}>{D.labels.up}</Label>
        <Label P={P} at={D.upAgain as [number, number]} dy={-36} opacity={enter(s, t.lands, 0.3) * arcsOut} color={C.amber}>{D.labels.upAgain}</Label>
        <Label P={P} at={D.p as [number, number]} dx={70} dy={40} opacity={pIn * (1 - enter(s, t.turns, 0.3))} color={C.blueL}>{D.labels.p}</Label>
        <Label P={P} at={D.pTimesI as [number, number]} dx={-20} dy={-40} opacity={enter(s, t.result, 0.3)} color={C.amber}>{D.labels.pTimesI}</Label>
      </svg>
      {/* "× i" tags on each quarter turn, and the equation */}
      {[[t.quarter, PI / 4, C.amber], [t.again, (3 * PI) / 4, C.violetL]].map(([at, a, col], k) =>
        <div key={k} style={{ position: 'absolute', left: P.p(4.05 * Math.cos(a as number), 0)[0] - 60, top: P.p(0, 4.05 * Math.sin(a as number))[1] - 45, width: 120, textAlign: 'center',
          opacity: enter(s, (at as number) + 0.3, 0.3) * arcsOut }}><Tex tex={String.raw`\times\, i`} color={col as string} size={56} /></div>)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: P.y(-2.6), display: 'flex', justifyContent: 'center', opacity: eq,
        transform: `translateY(-50%) scale(${0.92 + 0.08 * eq})` }}>
        <div style={{ padding: '10px 34px', borderRadius: 20, background: 'rgba(0,0,0,0.85)', border: `2px solid ${C.line}` }}>
          <Tex tex={String.raw`i \times i = -1`} color={C.text} size={76} /></div>
      </div>
    </AbsoluteFill>
  </TeachShell>; };
