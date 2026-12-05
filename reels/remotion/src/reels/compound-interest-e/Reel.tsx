// compound-interest-e — "Does paying more often grow it forever?": $1 at 100% a year, paid n times a year, climbs to a ceiling called e.
// Every value and label comes from data.json (computed and checked by compute.py); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, GlowDefs, TeachShell, beats, enter, exit, lerp, move, plane } from '../../kit';
import type { Sfx, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(0, 1180, 210);               // y in dollars → pixels; x is laid out by hand below
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  hook: B.line('hook'), dollar: B.word('hook', 'interest'), forever: B.word('hook', 'forever'),
  bars: [B.line('once'), B.line('half'), B.line('month'), B.line('day'), B.line('million'), B.line('ten')],
  slow: B.line('slow'), wall: B.line('wall'), level: B.line('level'), name: B.line('name'), close: B.line('close'),
};
export const REVEAL_AT = t.close;
const X = (i: number) => 150 + 130 * i;      // bar 0 is the $1 you start with; bars 1..6 are the six payment rates
const BW = 76;
const SFX: Sfx[] = [{ at: t.dollar, kind: 'pop', volume: 0.25 }, ...t.bars.map(at => ({ at, kind: 'tick' as const, volume: 0.25 })), { at: t.wall, kind: 'whoosh', volume: 0.2 }, { at: t.level, kind: 'chime', volume: 0.3 }];
const tops = [D.start.value, ...D.bars.map(b => b.value)];
const GROW = 0.8;

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const at = [t.dollar, ...t.bars];
  const grow = (i: number) => move(s, at[i] + 0.05, i === 0 ? 0.5 : GROW);
  const yTop = (i: number) => P.y(tops[i] * grow(i));
  const redIn = enter(s, t.forever, 0.4) * (1 - 0.8 * enter(s, t.wall, 0.4)) * exit(s, t.level + 0.4, 0.4);
  const line = move(s, t.wall, 0.9);
  const eY = P.y(D.e.value);
  const labelOp = (i: number) => enter(s, at[i] + GROW * 0.7, 0.3);
  return <TeachShell vo={vo} title="Does paying more often grow it *forever*?" reveal={{ at: REVEAL_AT, text: 'Compounding stalls just below *e*' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        <line x1={90} y1={P.y(0)} x2={1000} y2={P.y(0)} stroke={C.gridAxis} strokeWidth={3} opacity={enter(s, 0.1, 0.5)} />
        {/* the guess: it keeps going up, forever */}
        <g opacity={redIn} filter="url(#glowSoft)">
          <line x1={X(0)} y1={P.y(1) - 30} x2={X(0)} y2={540} stroke={C.red} strokeWidth={6} strokeDasharray="4 16" strokeLinecap="round" />
          <polygon points={`${X(0)},${510} ${X(0) - 22},${548} ${X(0) + 22},${548}`} fill={C.red} />
        </g>
        {/* the bars */}
        {tops.map((v, i) => <rect key={i} x={X(i) - BW / 2} y={yTop(i)} width={BW} height={Math.max(0, P.y(0) - yTop(i))} rx={8}
          fill={C.blueL} opacity={i === 0 ? 0.55 : 0.9} />)}
        {/* the tops joined: the climb flattening */}
        {tops.slice(2).map((_, k) => { const i = k + 2, a = enter(s, at[i] + 0.4, 0.5);
          return <line key={i} x1={X(i - 1)} y1={P.y(tops[i - 1])} x2={lerp(X(i - 1), X(i), a)} y2={lerp(P.y(tops[i - 1]), P.y(tops[i]), a)}
            stroke={C.violetL} strokeWidth={4} strokeLinecap="round" opacity={a > 0.02 ? 0.9 : 0} />; })}
        {/* the ceiling */}
        <line x1={90} y1={eY} x2={lerp(90, 1000, line)} y2={eY} stroke={C.amber} strokeWidth={7} strokeDasharray="14 12" opacity={line > 0 ? 1 : 0} />
        {/* labels */}
        {tops.map((v, i) => <text key={'v' + i} x={X(i)} y={yTop(i) - 16} fill={i === 0 ? C.muted : C.text} fontSize={i < 4 ? 36 : 32} fontWeight={800} textAnchor="middle" stroke={C.bg} strokeWidth={9} paintOrder="stroke"
          opacity={labelOp(i)} style={{ fontFamily: FONT, fontVariantNumeric: 'tabular-nums' }}>{i === 0 ? D.start.label : D.bars[i - 1].label}</text>)}
        {D.bars.map((b, i) => <text key={'n' + i} x={X(i + 1)} y={P.y(0) + 52} fill={C.blueL} fontSize={36} fontWeight={800} textAnchor="middle"
          opacity={enter(s, at[i + 1], 0.3)} style={{ fontFamily: FONT }}>{b.nLabel}</text>)}
        <text x={540} y={P.y(0) + 104} fill={C.muted} fontSize={32} fontWeight={700} textAnchor="middle" opacity={enter(s, t.bars[0], 0.4)} style={{ fontFamily: FONT }}>payments a year</text>
        <text x={X(0)} y={P.y(0) + 52} fill={C.muted} fontSize={32} fontWeight={700} textAnchor="middle" opacity={enter(s, t.dollar, 0.4)} style={{ fontFamily: FONT }}>start</text>
        <text x={X(0) + 40} y={500} fill={C.red} fontSize={40} fontWeight={800} opacity={redIn} style={{ fontFamily: FONT }}>forever?</text>
        <text x={640} y={480} fill={C.muted} fontSize={36} fontWeight={700} textAnchor="middle" opacity={enter(s, t.hook, 0.5) * exit(s, t.forever + 1.6, 0.4)} style={{ fontFamily: FONT }}>{D.premise}</text>
        <text x={330} y={eY - 22} fill={C.amber} fontSize={46} fontWeight={800} textAnchor="middle" opacity={enter(s, t.level, 0.4)} style={{ fontFamily: FONT }}>{D.e.label}</text>
        <text x={330} y={eY + 54} fill={C.amber} fontSize={64} fontWeight={800} textAnchor="middle" opacity={enter(s, t.name + 0.3, 0.4)} style={{ fontFamily: FONT }}>e</text>
      </svg>
    </AbsoluteFill>
  </TeachShell>; };
