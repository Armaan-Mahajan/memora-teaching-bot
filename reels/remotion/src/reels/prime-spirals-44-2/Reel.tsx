// prime-spirals-44-2: "The primes didn't make these spirals". Put n at n steps out and n radians round: every whole number
// falls on 44 arms, because 44 radians is 7 turns and one degree. Primes only leave 24 of the arms empty.
// A flat topic: tubes, arrows and balls in 3D, one 3D moment on the payoff. Positions and labels come from data.json
// (compute.py); the scene only zooms (edge number R) and every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, GlowDefs, Halo, SERIF, Stage3D, TeachShell, Tube, beats, coldOpen, enter, lerp, move, plane, useMoment } from '../../kit';
import type { V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 938, 378);             // radius 1 = the edge of the picture, y 560–1316
export const END_AT = B.end + 2.7;            // the 3D moment runs after the last word: "twenty" is read off a flat picture
export const DURATION = END_AT + 2.8;

const U = D.unit as [number, number][]; const ARMS = D.arms as number[][]; const KIND = D.kind as string[];
const L = D.labels; const [N1, N2, N3] = D.line;
const t = {
  rule: B.line('rule'), radians: B.word('rule', 'radians'), all: B.line('all'), every: B.word('all', 'every'), arms: B.line('arms'),
  count: B.word('arms', 'forty-four'), armsEnd: B.lineEnd('arms'), turn: B.line('turn'), up: B.word('turn', 'you'), turns: B.word('degree', 'turns'),
  one: B.word('degree', 'one'), arm: B.line('arm'), n2: B.word('arm', 'fifty-one'), n3: B.word('arm', 'ninety-five'), nearly: B.word('arm', 'nearly'), thats: B.word('arm', "that's"),
  skip: B.line('skip'), even: B.word('skip', 'even'), eleven: B.word('skip', 'multiples'), payoff: B.line('payoff'), use: B.word('payoff', 'use'),
};
export const REVEAL_AT = t.payoff;
export const MOMENT = { at: B.end + 0.1, dur: 2.1 };
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.45);

// the zoom: the number at the edge of the picture
const R_SEVEN = N1 * 1.08, R_TURN = N2 * 1.15, R_LINE = N3 * 1.1, R_ALL = D.N;
const logLerp = (a: number, b: number, k: number) => Math.exp(lerp(Math.log(a), Math.log(b), k));
const edge = (s: number) => {
  if (s < t.turn) return logLerp(R_SEVEN, R_ALL, move(s, t.all, Math.max(1.4, t.arms - t.all)));
  if (s < t.arm) return logLerp(R_ALL, R_TURN, move(s, t.turn, 0.8));
  if (s < t.thats) return logLerp(R_TURN, R_LINE, move(s, t.arm, 1.0));
  return logLerp(R_LINE, R_ALL, move(s, t.thats, 1.1)); };
const at = (n: number, R: number): [number, number] => [(n / R) * U[n][0], (n / R) * U[n][1]];
const at3 = (n: number, R: number, z = 0): V3 => [...at(n, R), z];
/** the curve through the numbers, up to parameter `to` */
const trail = (rows: number[][], to: number, R: number): V3[] => rows.filter(r => r[0] <= to).map(([q, c, d]) => [(q / R) * c, (q / R) * d, 0]);
const dots = (ns: number[], R: number, r: number) => ns.filter(n => n <= R).map(n => { const [x, y] = at(n, R); const X = P.x(x), Y = P.y(y);
  return `M${(X - r).toFixed(1)},${Y.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`; }).join('');
const FIRST = Array.from({ length: N1 }, (_, i) => i + 1);
const WHOLE = Array.from({ length: D.N }, (_, i) => i + 1);
const SWEEP_AT = t.turn + 0.7;              // the sweep runs once the zoom has settled, and ends on "turns"

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 540, [side]: 60, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontFamily: FONT, fontSize: 58, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const R = edge(s);
  const wide = s >= t.all && s < t.turn + 0.8 || s >= t.thats;                 // the far view, where the arms are
  // rule: the arrow turns to 7 radians while it reaches 7 steps
  const q7 = N1 * move(s, t.rule + 0.1, t.radians + 0.35 - t.rule);
  const ruleOn = 1 - enter(s, t.all, 0.4);
  const tip = (rows: number[][], q: number): [number, number] => { const a = rows.reduce((b, r) => (r[0] <= q ? r : b), rows[0]); return [(a[0] / R) * a[1], (a[0] / R) * a[2]]; };
  // turn / degree: the same arrow, 44 more
  const q44 = N1 + D.step * Math.min(1, Math.max(0, (s - SWEEP_AT) / (t.turns + 0.2 - SWEEP_AT)));
  const sweepOn = enter(s, t.turn + 0.45, 0.3) * (1 - enter(s, t.thats, 0.4));
  const nearOn = enter(s, t.turn + 0.45, 0.3) * (1 - enter(s, t.thats + 0.1, 0.4));
  // the arms of all the numbers light up one after another round the circle
  const lit = ARMS.length * Math.min(1, Math.max(0, (s - t.arms - 0.2) / Math.max(0.6, t.count + 0.5 - t.arms)));
  const tubesOn = 1 - enter(s, t.turn, 0.35);
  const skip = enter(s, t.skip, 0.5), payoff = enter(s, t.payoff, 0.4);
  const allOn = s < t.turn ? enter(s, t.all, 0.3) : s < t.thats ? 0.38 : 0.55 * (1 - skip);
  const dotR = lerp(4.6, 7, Math.min(1, Math.max(0, (Math.log(R_ALL) - Math.log(R)) / (Math.log(R_ALL) - Math.log(R_LINE)))));
  const myArm = enter(s, t.nearly, 0.4) * (1 - enter(s, t.skip + 0.2, 0.5));
  const line3 = [[N1, t.turn + 0.45], [N2, t.turns + 0.2], [N3, t.n3]] as const;
  const called = [t.arm, t.n2, t.n3];

  return (
    <AbsoluteFill>
      <Halo x={P.cx} y={P.cy} r={560} color={C.amber} opacity={0.8 * payoff * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {/* rule: 7 steps out, 7 radians round */}
        {s < t.all + 0.4 && <>
          <Tube path={trail(D.toSeven, q7, R)} r={9} color={C.blue} opacity={ruleOn} />
          <Arrow3D to={tip(D.toSeven, q7)} color={C.blueL} width={46} depth={30} opacity={ruleOn} />
          {FIRST.map(n => <Ball key={n} at={at3(n, R, 0.05)} r={n === N1 ? 38 : 27} color={n === N1 ? C.amber : C.blueL} opacity={ruleOn * enter(q7, n - 0.3, 0.25)} />)}
        </>}
        {/* all: the 44 arms */}
        {s >= t.arms && s < t.turn + 0.4 && ARMS.map((a, r) => r < lit && <Tube key={'a' + r} path={a.map(n => at3(n, R))} r={8} color={r % 2 ? C.violetL : C.blueL} opacity={tubesOn} />)}
        {/* turn: the sweep from 7 to 51 */}
        {sweepOn > 0 && <>
          <Tube path={trail(D.sweep, q44, R)} r={5} color={C.blue} opacity={sweepOn} />
          <Arrow3D to={tip(D.sweep, q44)} color={C.blueL} width={30} depth={24} opacity={sweepOn} />
        </>}
        {line3.map(([n, a]) => nearOn > 0 && <Ball key={'l' + n} at={at3(n, R, 0.05)} r={26} color={C.violetL} opacity={nearOn * enter(s, a, 0.25)} />)}
        {/* the arm of 7, 51, 95, … out to the edge */}
        {myArm > 0 && <Tube path={ARMS[N1].filter(n => n <= R).map(n => at3(n, R, 0.03))} r={13} color={C.violetL} opacity={myArm} />}
        {/* skip and payoff: empty arms as bare tubes, primes as balls */}
        {s >= t.skip && ARMS.map((a, r) => { const k = KIND[r]; if (k === 'prime') return null;
          const on = k === 'even' ? enter(s, t.even - 0.1, 0.4) : enter(s, t.eleven - 0.1, 0.4);
          return <Tube key={'e' + r} path={a.map(n => at3(n, R))} r={4} color={k === 'even' ? C.blue : C.violetL} opacity={on * lerp(0.85, 0.4, payoff)} />; })}
        {s >= t.skip && D.primes.map(p => <Ball key={'p' + p} at={at3(p, R, 0.02)} r={7.5} color={C.amber} opacity={skip} />)}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {allOn > 0 && (wide || nearOn > 0) && <path d={dots(WHOLE, R, dotR)} fill={C.blueL} opacity={allOn * (s >= t.arms && s < t.turn ? 1 - enter(s, t.arms, 0.8) : 1)} />}
        {/* the straight line through 7: 51 and 95 land just off it */}
        <line x1={P.cx} y1={P.cy} x2={P.x(U[N1][0])} y2={P.y(U[N1][1])} stroke={C.text} strokeWidth={4} strokeDasharray="4 14" strokeLinecap="round"
          opacity={nearOn * enter(s, t.turns + 0.2, 0.3)} />
        {FIRST.map(n => { const [x, y] = at(n, R); return <text key={n} x={P.x(x)} y={P.y(y) + (n === N1 ? 16 : 12)} textAnchor="middle" fontSize={n === N1 ? 46 : 34} fontWeight={800}
          fill={C.bg} opacity={ruleOn * enter(q7, n - 0.3, 0.25)} style={{ fontFamily: FONT }}>{n}</text>; })}
        {line3.map(([n, a], i) => { const [x, y] = at(n, R); const big = enter(s, called[i], 0.25);
          return <text key={n} x={P.x(x) + 38} y={P.y(y) + 52} fontSize={lerp(38, 54, big)} fontWeight={800} fill={C.text} stroke={C.bg} strokeWidth={10} paintOrder="stroke"
            opacity={nearOn * enter(s, a, 0.25)} style={{ fontFamily: FONT }}>{n}</text>; })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        <Readout side="left" name="steps" opacity={ruleOn * enter(s, t.rule, 0.3)}>{Math.floor(q7 + 0.02)}</Readout>
        <Readout side="right" name="radians" opacity={ruleOn * enter(s, t.rule, 0.3)}>{Math.floor(q7 + 0.02)}</Readout>
        <Readout side="left" name="arms" opacity={enter(s, t.count - 0.1, 0.3) * tubesOn}>{L.arms}</Readout>
        <Readout side="left" name="turned" opacity={sweepOn}>{q44 - N1 >= D.step ? L.rad : `${Math.floor(q44 - N1)} rad`}</Readout>
        <Readout side="right" name="that's" opacity={sweepOn * enter(s, t.turns, 0.3)}>{L.turns}
          <div style={{ color: C.amber, opacity: enter(s, t.one, 0.3) }}>{L.over}</div></Readout>
        <Readout side="left" name="primes on" opacity={enter(s, t.use - 0.1, 0.3)}><span style={{ color: C.amber }}>{L.left}</span>
          <span style={{ fontSize: 40 }}> {L.of}</span></Readout>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.radians + 0.4, kind: 'pop' }, { at: t.all, kind: 'whoosh', volume: 0.18 }, { at: t.turns + 0.2, kind: 'tick' }, { at: t.n3, kind: 'tick' },
      { at: t.thats, kind: 'whoosh', volume: 0.18 }, { at: t.payoff + 0.1, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
