// koch-snowflake: "This edge never ends", and a small tin of paint fills it. Part 1 of "Infinity, drawn".
// Cold open: line 1 plays over the finished, glowing snowflake (the payoff picture), then the reel rewinds and builds it.
// Every polygon, number and label comes from data.json (compute.py); every timing from the voice (beats).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, GlowDefs, Halo, SERIF, Solid, Stage3D, TeachShell, beats, coldOpen, enter, exit, lerp, plane, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 940, 640);             // side 1 = 640 px: the snowflake (radius 0.577) spans y 571–1309, x 171–909
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const levels = D.levels as Pt[][]; const flat = D.flat as Pt[][]; const adds = D.adds as Pt[][][];
const L = D.labels;
const t = {
  triangle: B.line('triangle'), thirds: B.line('thirds'), bumps: B.word('bumps', 'build'), four: B.line('four'),
  example: B.line('example'), went: B.word('example', 'four', 2), again: B.word('again', 'grows'), againNum: B.line('again-num'),
  every: B.line('every'), everyFour: B.word('every', 'four'), fifty: B.line('fifty'), areaAsk: B.line('area-ask'),
  areaAdd: B.line('area-add'), shrink: B.word('area-add', 'shrink'), areaNums: B.line('area-nums'), two: B.word('area-nums', 'two'),
  areaSum: B.line('area-sum'), never: B.word('area-sum', 'never'), history: B.line('history'), coast: B.line('coast'),
  shorter: B.word('coast', 'shorter'), longer: B.word('coast', 'longer'), payoff: B.line('payoff'), next: B.line('next'),
};
export const REVEAL_AT = t.payoff;
// the one 3D moment: the teaser line, when nothing is read off the picture (the snowflake turns as a solid tile)
export const MOMENT = { at: t.next + 0.3, dur: Math.min(2.8, END_AT - 0.5 - (t.next + 0.3)) };
// the cold open: the payoff picture (finished snowflake, glowing edge, halo) under line 1, then the rewind
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.9);

// the five rounds, each growing its bumps out of the flat sides
const GROW: [number, number][] = [[t.bumps, 1.2], [t.again, 1.1], [t.every + 0.1, 0.9], [t.everyFour, 0.9], [t.fifty + 0.1, 1.1]];
const lerpPoly = (a: Pt[], b: Pt[], k: number): Pt[] => a.map((p, i) => [lerp(p[0], b[i][0], k), lerp(p[1], b[i][1], k)]);
const shape = (s: number): { pts: Pt[]; done: number } => {
  let done = 0;
  for (let n = 0; n < GROW.length; n++) {
    const [at, dur] = GROW[n];
    if (s < at) break;
    const k = Math.min(1, (s - at) / dur);
    if (k < 1) return { pts: lerpPoly(flat[n], levels[n + 1], k * k * (3 - 2 * k)), done: n };
    done = n + 1;
  }
  return { pts: levels[done], done };
};
const path = (pts: Pt[]) => 'M' + pts.map(([x, y]) => `${P.x(x).toFixed(1)},${P.y(y).toFixed(1)}`).join('L') + 'Z';

/** a readout in the stage's top corners: small-caps name, then the value */
const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const mk = useMoment(MOMENT, END_AT), flatK = 1 - mk;
  const { pts, done } = shape(s);
  const grow0 = enter(s, t.triangle, 0.7);
  const drawn = s < t.thirds ? pts.map(([x, y]) => [x * grow0, y * grow0] as Pt) : pts;
  const coast = enter(s, t.coast, 0.4) * (1 - enter(s, t.payoff, 0.5));
  const fillOp = (s < t.triangle ? 0 : 1) * (1 - 0.6 * coast);
  const areaOn = enter(s, t.areaAsk, 0.4) * (1 - enter(s, t.history, 0.4));
  const payoff = enter(s, t.payoff, 0.6);
  // the edge readout: 3 → 4 → 5⅓ → … then fifty rounds
  const edgeOn = enter(s, t.example, 0.35) * (1 - enter(s, t.areaAsk, 0.4));
  const edgeIdx = Math.min(done, L.edge.length - 1);
  const fiftyOn = enter(s, t.fifty + 1.3, 0.35);
  // the area readout: 1 + 1/3 + 4/27 + … = 8/5
  const terms = [enter(s, t.areaNums, 0.3), enter(s, t.areaNums + 0.9, 0.3), enter(s, t.two, 0.3)];
  const sum = enter(s, t.areaSum + 0.6, 0.4);
  // the rounds' added triangles light up in amber, one round after another
  const roundOn = (n: number) => areaOn * enter(s, t.areaAdd + 0.35 * n, 0.3);
  // the coast: three ruler walks along the bottom side, each shorter
  const rulerK = [enter(s, t.coast + 0.5, 0.9), enter(s, t.shorter, 0.9), enter(s, t.longer - 0.2, 0.9)];
  const rulerCol = [C.blueL, C.violetL, C.amber];
  const four = enter(s, t.four, 0.3) * (1 - enter(s, t.example + 0.6, 0.4));

  return (
    <AbsoluteFill>
      <Halo x={P.cx} y={P.cy} r={560} color={C.amber} opacity={0.9 * payoff * flatK} />
      <Halo x={P.cx} y={P.cy} r={520} color={C.blueL} opacity={0.5 * areaOn} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        <Solid pts={drawn} color={C.blue} depth={28} opacity={fillOp} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flatK }}>
        <GlowDefs />
        {/* the rounds' added triangles (area lines) */}
        {adds.map((round, n) => <g key={n} opacity={roundOn(n)}>
          {round.map((tri, i) => <path key={i} d={path(tri)} fill={C.amber} fillOpacity={0.55 - 0.06 * n} />)}</g>)}
        {/* the edge itself: amber, glowing, the thing that never ends */}
        <path d={path(drawn)} fill="none" stroke={C.amber} strokeWidth={payoff > 0 ? 5 + 2 * payoff : 5} strokeLinejoin="round"
          filter="url(#glowSoft)" opacity={(s < t.triangle ? 0 : 1) * (1 - 0.5 * coast)} />
        {/* thirds on every side */}
        {(D.thirds as Pt[]).map((p, i) => <circle key={i} cx={P.x(p[0])} cy={P.y(p[1])} r={14} fill={C.text}
          opacity={enter(s, t.thirds + 0.1 * i, 0.25) * (1 - enter(s, t.bumps, 0.3))} />)}
        {/* four pieces per side: level 1's twelve pieces, alternating */}
        {four > 0 && levels[1].map((p, i) => { const q = levels[1][(i + 1) % levels[1].length];
          return <line key={i} x1={P.x(p[0])} y1={P.y(p[1])} x2={P.x(q[0])} y2={P.y(q[1])} stroke={i % 2 ? C.violetL : C.text}
            strokeWidth={14} strokeLinecap="round" opacity={four} />; })}
        {/* the ruler walks */}
        {(D.rulers as Pt[][]).map((r, k) => { const n = Math.floor(rulerK[k] * (r.length - 1) + 1e-6);
          return <g key={k} opacity={coast * (k === 2 ? 1 : 1 - 0.55 * enter(s, k === 0 ? t.shorter : t.longer - 0.2, 0.3))}>
            <polyline points={r.slice(0, n + 1).map(([x, y]) => `${P.x(x)},${P.y(y) - 26 * (k + 1)}`).join(' ')} fill="none"
              stroke={rulerCol[k]} strokeWidth={k === 0 ? 10 : 8} strokeLinejoin="round" />
            {r.slice(0, n + 1).map(([x, y], i) => <circle key={i} cx={P.x(x)} cy={P.y(y) - 26 * (k + 1)} r={k === 2 ? 4 : 7} fill={rulerCol[k]} />)}
          </g>; })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flatK }}>
        <Readout side="left" name="edge" opacity={edgeOn}>
          {fiftyOn > 0.5 ? <span style={{ color: C.amber }}>{L.fifty}</span> : <>{L.edge[edgeIdx]}
            <span style={{ fontSize: 34, color: C.amber, marginLeft: 14, opacity: enter(s, t.every, 0.3) }}>{L.times}</span></>}
        </Readout>
        <Readout side="right" name="area" opacity={areaOn}>
          <span>{L.area[0]}</span>
          {terms[0] > 0 && <span style={{ color: C.amber, opacity: terms[0], fontSize: 44 }}> {L.area[1]}</span>}
          {terms[2] > 0 && <span style={{ color: C.amber, opacity: terms[2], fontSize: 44 }}> {L.area[2]}</span>}
          <div style={{ fontSize: 64, color: C.amber, opacity: sum, textShadow: `0 0 26px ${C.amber}88` }}>= {L.limit}</div>
        </Readout>
        <Readout side="right" name="ruler · length" opacity={coast}>
          {L.rulers.map((r, k) => <div key={k} style={{ fontSize: 44, color: rulerCol[k], opacity: rulerK[k] > 0.05 ? 1 : 0 }}>
            {r} → {L.measured[k]}</div>)}
        </Readout>
        {/* the history line: a name and a year, set like a caption in a book */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: P.cy - 50, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic',
          fontSize: 64, color: C.text, textShadow: '0 2px 20px rgba(3,6,16,0.9)', opacity: enter(s, t.history + 0.2, 0.4) * exit(s, t.coast, 0.3) }}>
          {L.koch}<div style={{ fontStyle: 'normal', fontSize: 52, color: C.amber }}>{L.year}</div></div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[...GROW.map(([at]) => ({ at, kind: 'whoosh' as const, volume: 0.16 })), { at: t.areaSum + 0.6, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;

