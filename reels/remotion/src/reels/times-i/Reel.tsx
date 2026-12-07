// times-i — "Why does i × i = −1?": multiplying by i is a quarter turn.
// Every coordinate and label comes from data.json (written and checked by compute.py); every timing comes from the
// voiceover via beats(). Nothing here is a hand-typed number except layout (where the plane sits on the frame).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arc, C, GlowDefs, Grid, Label, Region, Sector, TeachShell, Tex, beats, enter, lerp, move, plane, exit } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 960, 150);             // radius 3 spans the stage: x 90–990, y 510–960 (FORMAT.md "Fill the frame")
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
const W = 0.3, HEAD_W = 0.55, HEAD = 0.6;   // the number's arrow: half-width, head half-width, head length (plane units)

/** A number drawn as a thick filled arrow from the origin to `tip` (plane values): the subject of every line. */
const Bar: React.FC<{ tip: [number, number]; color: string; opacity?: number }> = ({ tip, color, opacity = 1 }) => {
  const L = Math.hypot(...tip); if (L < 0.25 || opacity <= 0) return null;
  const ux = tip[0] / L, uy = tip[1] / L, h = Math.min(HEAD, L * 0.4);
  const at = (a: number, b: number): [number, number] => [ux * a - uy * b, uy * a + ux * b];
  return <Region P={P} pts={[at(0, -W), at(L - h, -W), at(L - h, -HEAD_W), at(L, 0), at(L - h, HEAD_W), at(L - h, W), at(0, W)]} color={color} opacity={opacity} />; };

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
  const halfArc = s >= t.half && s < t.ask + 0.4 ? ang : s >= t.ask + 0.4 ? PI : 0;
  const halfOut = 1 - enter(s, t.quarter - 0.3, 0.3);     // the half turn stays up while the question is asked
  const grow = enter(s, 0.2, 0.6);                          // the opening arrow grows out of 0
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
        {/* the number line is the subject of the opening lines: drawn as an object, it settles into an axis once the plane arrives */}
        <line x1={P.x(-3.2)} y1={P.cy} x2={P.x(3.2)} y2={P.cy} stroke={C.gridAxis} strokeWidth={4} opacity={enter(s, 0.1, 0.5) * planeIn} />
        <g opacity={enter(s, 0.1, 0.5) * (1 - planeIn)}>
          <line x1={P.x(-3.2)} y1={P.cy} x2={P.x(3.2)} y2={P.cy} stroke={C.muted} strokeWidth={8} strokeLinecap="round" />
          {[-3, -2, -1, 0, 1, 2, 3].map(n => <line key={n} x1={P.x(n)} y1={P.cy - 22} x2={P.x(n)} y2={P.cy + 22} stroke={C.muted} strokeWidth={6} strokeLinecap="round" />)}
        </g>
        <Grid P={P} r={3} reveal={planeIn} axes="both" opacity={0.4 * planeIn} />
        {/* number-line ticks, faded once the plane is up */}
        {[-3, -2, -1, 0, 1, 2, 3].map(n => <Label key={n} P={P} at={[n, 0]} dy={W * P.unit + 44} size={40} color={C.muted} opacity={enter(s, 0.3 + 0.05 * (n + 3), 0.3) * (1 - 0.75 * planeIn)}>{n < 0 ? `−${-n}` : n}</Label>)}
        <Sector P={P} rad={r3} a0={0} a1={halfArc} color={C.amber} opacity={halfOut} />
        <Arc P={P} rad={r3} a0={0} a1={halfArc} color={C.amber} opacity={halfOut} />
        {/* "half of a half turn": the half disc split down the middle while the question is asked */}
        {s >= t.ask + 0.4 && s < t.quarter && <line x1={P.cx} y1={P.cy} x2={P.cx} y2={P.y(r3)} stroke={C.text} strokeWidth={6}
          strokeDasharray="14 16" strokeLinecap="round" opacity={enter(s, t.ask + 1.0, 0.4) * halfOut} />}
        <Sector P={P} rad={r3} a0={0} a1={q1} color={C.amber} opacity={arcsOut} />
        <Sector P={P} rad={r3} a0={PI / 2} a1={PI / 2 + q2} color={C.violetL} opacity={arcsOut} />
        <Arc P={P} rad={r3} a0={0} a1={q1} color={C.amber} opacity={arcsOut} />
        <Arc P={P} rad={r3} a0={PI / 2} a1={PI / 2 + q2} color={C.violetL} opacity={arcsOut} />
        <Bar tip={[dot[0] * (s < t.flip ? grow : 1), dot[1]]} color={C.blueL} opacity={dotOpacity} />
        {/* the any-point demo */}
        {s >= t.any && <>
          <Bar tip={D.p as [number, number]} color={C.faint} opacity={pIn * enter(s, t.turns, 0.3) * 0.8} />
          <Sector P={P} rad={pr} a0={pAng} a1={pAng + pTurn} color={C.amber} />
          <Arc P={P} rad={pr} a0={pAng} a1={pAng + pTurn} color={C.amber} />
          <Bar tip={pNow} color={C.blueL} opacity={pIn} />
        </>}
      </svg>
      {/* labels, printed from data.json */}
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <Label P={P} at={three} dy={-72} opacity={enter(s, 0.6, 0.3) * (1 - enter(s, t.flip, 0.2))} color={C.blueL}>{D.labels.three}</Label>
        <Label P={P} at={D.flipped as [number, number]} dy={-72} opacity={enter(s, t.flip + 0.8, 0.3) * (1 - enter(s, t.half - 0.2, 0.2))} color={C.amber}>{D.labels.flipped}</Label>
        <Label P={P} at={D.up as [number, number]} dx={-110} dy={-10} opacity={enter(s, t.up, 0.3) * arcsOut} color={C.blueL}>{D.labels.up}</Label>
        <Label P={P} at={D.upAgain as [number, number]} dy={-72} opacity={enter(s, t.lands, 0.3) * arcsOut} color={C.amber}>{D.labels.upAgain}</Label>
        <Label P={P} at={D.p as [number, number]} dx={70} dy={40} opacity={pIn * (1 - enter(s, t.turns, 0.3))} color={C.blueL}>{D.labels.p}</Label>
        <Label P={P} at={D.pTimesI as [number, number]} dx={-30} dy={-70} opacity={enter(s, t.result, 0.3)} color={C.amber}>{D.labels.pTimesI}</Label>
      </svg>
      {/* "× i" tags on each quarter turn, and the equation */}
      {[[t.quarter, PI / 4, C.amber], [t.again, (3 * PI) / 4, C.violetL]].map(([at, a, col], k) =>
        <div key={k} style={{ position: 'absolute', left: P.p(3.6 * Math.cos(a as number), 0)[0] - 60, top: P.p(0, 3.6 * Math.sin(a as number))[1] - 45, width: 120, textAlign: 'center',
          opacity: enter(s, (at as number) + 0.3, 0.3) * arcsOut }}><Tex tex={String.raw`\times\, i`} color={col as string} size={56} /></div>)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: P.y(-1.8), display: 'flex', justifyContent: 'center', opacity: eq,
        transform: `translateY(-50%) scale(${0.92 + 0.08 * eq})` }}>
        <div style={{ padding: '10px 34px', borderRadius: 20, background: 'rgba(0,0,0,0.85)', border: `2px solid ${C.line}` }}>
          <Tex tex={String.raw`i \times i = -1`} color={C.text} size={76} /></div>
      </div>
    </AbsoluteFill>
  </TeachShell>; };
