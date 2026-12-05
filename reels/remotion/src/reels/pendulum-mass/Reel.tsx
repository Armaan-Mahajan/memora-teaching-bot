// pendulum-mass — "Does a heavy pendulum swing slower?": a 1 kg and a 10 kg bob on the same 1 m string swing together.
// Positions and speeds are simulated in compute.py (RK4, checked against the exact period); this file plays them back
// at real speed. Every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, GlowDefs, TeachShell, Tex, beats, enter, exit, sampleAt } from '../../kit';
import type { Sfx, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  hook: B.line('hook'), release: B.word('go', 'go'), speeds: B.line('speeds'), pull: B.line('pull'), move: B.line('move'),
  cancel: B.line('cancel'), left: B.line('left'), time: B.line('time'), close: B.line('close'),
};
export const REVEAL_AT = t.close;
const SFX: Sfx[] = [{ at: t.hook, kind: 'pop', volume: 0.25 }, { at: t.release, kind: 'whoosh', volume: 0.25 }, { at: t.cancel, kind: 'chime', volume: 0.3 }];

const PIVOT_Y = 520, UNIT = 480;                    // 1 m of string = 480 px
const PX = [340, 740];                              // light, heavy
const COL = [C.blueL, C.violetL];
const RAD = D.masses.map(m => 24 * Math.cbrt(m));   // equal density: radius grows as the cube root of mass
const ARROW_PX_PER_N = 2;

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const run = s - t.release;
  const state = D.masses.map((_, i) => {
    const [th, v] = run <= 0 ? [D.th0, 0] : sampleAt(D.samples[i], D.hz, run);
    const bx = PX[i] + D.L * UNIT * Math.sin(th), by = PIVOT_Y + D.L * UNIT * Math.cos(th);
    return { th, v: Math.abs(v), bx, by }; });
  const arrowsOn = enter(s, t.pull, 0.4) * exit(s, t.cancel + 0.2, 0.4);
  const speedsOn = enter(s, t.speeds, 0.4) * exit(s, t.pull + 0.1, 0.3);
  const eqOn = enter(s, t.cancel, 0.4) * exit(s, t.left + 0.1, 0.3);
  const gOn = enter(s, t.left + 0.6, 0.4) * exit(s, t.time + 0.1, 0.3);
  const lenOn = enter(s, t.left, 0.4);
  const timeOn = enter(s, t.time + 0.4, 0.4);
  const emphasize = s >= t.move && s < t.cancel;
  return <TeachShell vo={vo} title="Does a heavy pendulum swing *slower*?" reveal={{ at: REVEAL_AT, text: "Swing time doesn't depend on *mass*" }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        <line x1={200} y1={PIVOT_Y} x2={880} y2={PIVOT_Y} stroke={C.gridAxis} strokeWidth={10} strokeLinecap="round" opacity={enter(s, 0.1, 0.5)} />
        {state.map((p, i) => {
          const a = enter(s, t.hook + 0.3 * i, 0.5);
          const len = D.weights[i] * ARROW_PX_PER_N, h = Math.min(30, len * 0.45);
          return <g key={i} opacity={a}>
            <line x1={PX[i]} y1={PIVOT_Y} x2={p.bx} y2={p.by} stroke={C.muted} strokeWidth={5} strokeLinecap="round" />
            <circle cx={PX[i]} cy={PIVOT_Y} r={9} fill={C.muted} />
            <g opacity={arrowsOn} filter="url(#glowSoft)">
              <line x1={p.bx} y1={p.by + RAD[i]} x2={p.bx} y2={p.by + len - h + 2} stroke={C.amber} strokeWidth={8} strokeLinecap="round" />
              <polygon points={`${p.bx},${p.by + len + RAD[i]} ${p.bx - h * 0.55},${p.by + len + RAD[i] - h} ${p.bx + h * 0.55},${p.by + len + RAD[i] - h}`} fill={C.amber} />
            </g>
            <circle cx={p.bx} cy={p.by} r={RAD[i] + 7} fill={COL[i]} opacity={0.18} />
            <circle cx={p.bx} cy={p.by} r={RAD[i]} fill={COL[i]} stroke={C.bg} strokeWidth={3} />
            <text x={p.bx} y={p.by + len + RAD[i] + 46} fill={C.amber} fontSize={40} fontWeight={800} textAnchor="middle" opacity={arrowsOn}
              style={{ fontFamily: FONT, fontVariantNumeric: 'tabular-nums' }}>{D.weightLabels[i]}</text>
            <text x={PX[i]} y={PIVOT_Y - 36} fill={emphasize ? C.amber : COL[i]} fontSize={46} fontWeight={800} textAnchor="middle" style={{ fontFamily: FONT }}>{D.massLabels[i]}</text>
            <text x={PX[i]} y={1240} fill={C.text} fontSize={44} fontWeight={800} textAnchor="middle" opacity={speedsOn}
              style={{ fontFamily: FONT, fontVariantNumeric: 'tabular-nums' }}>{`${p.v.toFixed(2)} m/s`}</text>
            <text x={PX[i]} y={1160} fill={COL[i]} fontSize={40} fontWeight={800} textAnchor="middle" opacity={timeOn}
              style={{ fontFamily: FONT }}>{`one swing: ${D.periodLabel}`}</text>
          </g>; })}
        {/* the string length */}
        <g opacity={lenOn}>
          <line x1={150} y1={PIVOT_Y} x2={150} y2={PIVOT_Y + UNIT} stroke={C.amber} strokeWidth={4} />
          <line x1={134} y1={PIVOT_Y} x2={166} y2={PIVOT_Y} stroke={C.amber} strokeWidth={4} />
          <line x1={134} y1={PIVOT_Y + UNIT} x2={166} y2={PIVOT_Y + UNIT} stroke={C.amber} strokeWidth={4} />
          <text x={96} y={PIVOT_Y + UNIT / 2 + 14} fill={C.amber} fontSize={44} fontWeight={800} textAnchor="middle" style={{ fontFamily: FONT }}>{D.lengthLabel}</text>
        </g>
        <text x={540} y={1210} fill={C.amber} fontSize={52} fontWeight={800} textAnchor="middle" opacity={gOn} style={{ fontFamily: FONT }}>{D.gLabel}</text>
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1190, display: 'flex', justifyContent: 'center', opacity: eqOn, transform: 'translateY(-50%)' }}>
        <div style={{ padding: '10px 34px', borderRadius: 20, background: 'rgba(0,0,0,0.85)', border: `2px solid ${C.line}` }}>
          <Tex tex={String.raw`\dfrac{\textcolor{#fbbf24}{m}\times g}{\textcolor{#fbbf24}{m}} = g`} color={C.text} size={72} /></div>
      </div>
    </AbsoluteFill>
  </TeachShell>; };
