// block-overhang-2: "This stack can lean out as far as you like". Part 3 of "Infinity, drawn".
// Cold open: line 1 plays over the finished 227-block stack leaning three blocks out (the payoff picture), then the reel
// rewinds and builds it: four blocks slide out until they just balance, then the stack doubles and doubles.
// Every block position, balance point and number comes from data.json (compute.py); every timing from the voice (beats).
// Layout (px per block, layer height, where the table edge sits) is chosen here per stack size; positions are data.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, GlowDefs, Halo, SERIF, Solid, Stage3D, TeachShell, beats, coldOpen, enter, exit, lerp, move, plane, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 935, 100);              // the 3D layer's plane: we place everything in frame pixels and convert
const toP = ([x, y]: Pt): Pt => [(x - P.cx) / P.unit, (P.cy - y) / P.unit];
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const L = D.labels;
type Stack = { right: number[]; lean: number; outline: number[][] };
const ST = D.stacks as unknown as Record<string, Stack>;

const t = {
  four: B.line('four'), slide: B.line('slide'), past: B.line('past'), balance: B.line('balance'), edge: B.word('balance', 'point'),
  example: B.line('example'), quarter: B.word('example', 'quarter'), sixth: B.word('example', 'sixth'), eighth: B.word('example', 'eighth'),
  sum: B.line('sum'), sumNum: B.word('sum', 'twenty-five'), ask: B.line('ask'), no: B.word('ask', 'no'),
  double: B.line('double'), dQuarter: B.word('double', 'quarter'), again: B.line('again'), always: B.word('again', 'always'),
  slow: B.line('slow'), thirty: B.word('slow', 'thirty-one'), three: B.line('three'), hundred: B.word('three', 'two'),
  history: B.line('history'), corbel: B.line('corbel'), atreus: B.word('corbel', 'treasury'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
// the one 3D moment: the second half of the payoff line, once the answer is on screen and nothing is read off the picture
export const MOMENT = { at: t.payoff + 1.1, dur: Math.min(2.6, END_AT - 0.4 - (t.payoff + 1.1)) };
// the cold open: the payoff picture (227 blocks, three blocks out, glowing) under line 1, then the rewind
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.5);

// layout per stack size: px per block length, px per layer, and the table edge (x px). The table top is TABLE_Y.
const TABLE_Y = 1250;
const VIEW: Record<number, { u: number; h: number }> = { 4: { u: 300, h: 100 }, 8: { u: 300, h: 64 }, 16: { u: 280, h: 33 },
  32: { u: 265, h: 16.5 }, 31: { u: 265, h: 17 }, 227: { u: 215, h: 2.3 } };
const viewOf = (n: number) => { const v = VIEW[n]; return { ...v, edge: 1000 - ST[String(n)].lean * v.u - (n === 4 ? 80 : 20) }; };
type View = { u: number; h: number; edge: number };
const lerpView = (a: View, b: View, k: number): View => ({ u: lerp(a.u, b.u, k), h: lerp(a.h, b.h, k), edge: lerp(a.edge, b.edge, k) });
const px = (v: View, x: number, layer: number): Pt => [v.edge + x * v.u, TABLE_Y - layer * v.h];

// which stack is on screen, by line (each change morphs over 0.7 s)
const SEGS: [number, number][] = [[0, 4], [t.double, 8], [t.again, 16], [t.always, 32], [t.slow, 31], [t.three, 227]];
const segAt = (s: number) => { let i = 0; for (let j = 0; j < SEGS.length; j++) if (s >= SEGS[j][0]) i = j; return i; };

// the slide: top block first by ½, then the top two by ¼, the top three by ⅙, all four by ⅛ (each state balances)
const STEPS = D.steps4 as number[];
const slideK = (s: number, j: number) => move(s, t.slide + 0.15 + 0.5 * j, 0.55);
const right4 = (s: number) => [0, 1, 2, 3].map(k => { let x = 0; for (let j = k; j < 4; j++) x += STEPS[j] * slideK(s, j); return x; });

const BLK = [C.blueL, C.blue];
const rect = (v: View, x0: number, x1: number, l0: number, l1: number): Pt[] =>
  [px(v, x0, l0), px(v, x1, l0), px(v, x1, l1), px(v, x0, l1)].map(toP);

/** a readout in the stage's top corners: small-caps name, then the value */
const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const i = segAt(s), cur = SEGS[i][1], prev = SEGS[Math.max(0, i - 1)][1];
  const mk = i === 0 ? 1 : move(s, SEGS[i][0], 0.7);
  const view = lerpView(viewOf(prev), viewOf(cur), mk);
  // the corbelled roof replaces the stack on its line; the history line dims it
  const corbel = enter(s, t.corbel, 0.5) * (1 - enter(s, t.payoff, 0.5));
  const dim = 1 - 0.65 * enter(s, t.history, 0.4) * (1 - enter(s, t.corbel, 0.4));
  const stackOp = (s < t.four ? 0 : 1) * (1 - corbel) * dim;
  const payoff = enter(s, t.payoff, 0.6);

  // the stacks drawn: n = 4 block by block (sliding), bigger ones block by block up to 32, 227 as one outline
  const blocks = (n: number, op: number) => {
    if (op <= 0.01) return null;
    if (n === 4) {
      const r = right4(s); const drop = (k: number) => enter(s, t.four + 0.12 * (3 - k), 0.35);
      return r.map((x, k) => <Solid key={'b4' + k} pts={rect(view, x - 1, x, 3 - k, 4 - k).map(([a, b]) => [a, b + (1 - drop(k)) * 0.6] as Pt)}
        color={BLK[k % 2]} depth={34} opacity={op * drop(k)} />);
    }
    const st = ST[String(n)];
    if (n === 227) return <Solid key="b227" pts={st.outline.map(([x, l]) => toP(px(view, x, l)))} color={payoff > 0 ? C.blueL : C.blue} depth={30} opacity={op} />;
    return st.right.map((x, k) => <Solid key={`b${n}-${k}`} pts={rect(view, x - 1, x, n - 1 - k, n - k)} color={BLK[k % 2]}
      depth={Math.min(30, view.h * 1.2)} bevel={Math.min(5, view.h / 4)} opacity={op} />);
  };

  // the corbelled roof: two mirrored four-block stacks on two walls, meeting in the middle
  const cu = 220, ch = 78, gapPx = D.gap * cu, xl = 540 - gapPx / 2, xr = 540 + gapPx / 2, wallTop = TABLE_Y - 40;
  const r4 = ST['4'].right;
  const cRect = (x0: number, x1: number, l0: number, l1: number): Pt[] =>
    [[x0, wallTop - l0 * ch], [x1, wallTop - l0 * ch], [x1, wallTop - l1 * ch], [x0, wallTop - l1 * ch]].map(p => toP(p as Pt));

  // the example: each block's step past the one under it, in amber, labelled ½ ¼ ⅙ ⅛
  const stepOn = [t.example, t.quarter, t.sixth, t.eighth].map(at => enter(s, at, 0.3) * (1 - enter(s, t.ask, 0.4)));
  const r = right4(s), v4 = viewOf(4);
  const leanOn = enter(s, t.past, 0.35) * (1 - enter(s, t.history, 0.4));
  const balOn = (k: number) => enter(s, t.balance + 0.5 + 0.45 * k, 0.3) * (1 - enter(s, t.example, 0.4));
  const com = D.com4 as number[], edges = D.edges4 as number[];
  // the ruler under the overhang: 1, 2, 3 block lengths out (lines 'slow' and 'three')
  const ruler = enter(s, t.slow, 0.4) * (1 - enter(s, t.history, 0.4));
  const mark = (x: number) => view.edge + x * view.u;
  const twoOn = enter(s, t.thirty, 0.3) * ruler, threeOn = enter(s, t.hundred, 0.3) * ruler;

  const leanVal = cur === 4 ? (s < t.sumNum ? L.sum4dec : L.sum4) : L.lean[String(cur) as keyof typeof L.lean];
  const gain = cur === 8 || cur === 16 || cur === 32 ? L.gain[String(cur) as keyof typeof L.gain] : null;

  return (
    <AbsoluteFill>
      <Halo x={mark(1.5)} y={TABLE_Y - 330} r={560} color={C.amber} opacity={0.85 * payoff * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {/* the table: everything left of the edge */}
        <Solid pts={[[-60, TABLE_Y], [view.edge, TABLE_Y], [view.edge, 1345], [-60, 1345]].map(p => toP(p as Pt))} color={C.violet} depth={60}
          opacity={(s < 0.05 ? 0 : 1) * (1 - corbel)} />
        {blocks(prev, stackOp * (1 - mk))}
        {blocks(cur, stackOp * mk)}
        {/* the corbelled roof */}
        <Solid pts={[[-60, wallTop], [xl, wallTop], [xl, 1345], [-60, 1345]].map(p => toP(p as Pt))} color={C.violet} depth={60} opacity={corbel} />
        <Solid pts={[[xr, wallTop], [1140, wallTop], [1140, 1345], [xr, 1345]].map(p => toP(p as Pt))} color={C.violet} depth={60} opacity={corbel} />
        {r4.map((x, k) => <Solid key={'cl' + k} pts={cRect(xl + (x - 1) * cu, xl + x * cu, 3 - k, 4 - k)} color={BLK[k % 2]} depth={34} opacity={corbel} />)}
        {r4.map((x, k) => <Solid key={'cr' + k} pts={cRect(xr - x * cu, xr - (x - 1) * cu, 3 - k, 4 - k)} color={BLK[(k + 1) % 2]} depth={34} opacity={corbel} />)}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {/* the table edge, a faint plumb line up from it */}
        <line x1={view.edge} y1={TABLE_Y} x2={view.edge} y2={540} stroke={C.muted} strokeWidth={3} strokeDasharray="6 12"
          opacity={0.5 * stackOp * (s >= t.four ? 1 : 0)} />
        {/* the example's steps */}
        {cur === 4 && r.map((x, k) => { const x0 = k < 3 ? r[k + 1] : 0; const [ax, ay] = px(v4, x0, 4 - k), [bx, by] = px(v4, x, 3 - k);
          return <g key={'st' + k} opacity={stepOn[k]}>
            <rect x={ax} y={ay} width={bx - ax} height={by - ay} fill={C.amber} fillOpacity={0.75} filter="url(#glowSoft)" />
            <text x={bx + 46} y={(ay + by) / 2 + 18} fill={C.amber} fontSize={54} fontWeight={800} textAnchor="middle">{L.steps[k]}</text>
          </g>; })}
        {/* the balance points: the blocks above each edge balance right on it */}
        {cur === 4 && com.map((c, k) => { const [cx, cy] = px(v4, c, 4 - (k + 1) / 2), [ex, ey] = px(v4, edges[k], 3 - k);
          return <g key={'bp' + k} opacity={balOn(k)}>
            <line x1={cx} y1={cy} x2={ex} y2={ey} stroke={C.amber} strokeWidth={6} strokeDasharray="4 10" />
            <circle cx={cx} cy={cy} r={20} fill={C.amber} stroke={C.bg} strokeWidth={4} />
            <circle cx={ex} cy={ey} r={10} fill={C.text} />
          </g>; })}
        {/* the ruler under the overhang */}
        <g opacity={ruler}>
          <line x1={mark(0)} y1={TABLE_Y + 34} x2={mark(3.05)} y2={TABLE_Y + 34} stroke={C.textSoft} strokeWidth={5} />
          {[1, 2, 3].map(x => <line key={x} x1={mark(x)} y1={TABLE_Y + 18} x2={mark(x)} y2={TABLE_Y + 50} stroke={C.textSoft} strokeWidth={5} />)}
          <line x1={mark(2)} y1={TABLE_Y + 18} x2={mark(2)} y2={560} stroke={C.amber} strokeWidth={6} strokeDasharray="6 12" opacity={twoOn} />
          <text x={mark(2)} y={TABLE_Y + 76} fill={C.amber} fontSize={36} fontWeight={800} textAnchor="middle" opacity={twoOn}>{L.two}</text>
          <line x1={mark(3)} y1={TABLE_Y + 18} x2={mark(3)} y2={560} stroke={C.amber} strokeWidth={6} strokeDasharray="6 12" opacity={threeOn} />
          <text x={mark(3)} y={TABLE_Y + 76} fill={C.amber} fontSize={36} fontWeight={800} textAnchor="middle" opacity={threeOn}>{L.three}</text>
        </g>
        {/* the payoff: the whole stack's edge glows */}
        {payoff > 0 && cur === 227 && <path d={'M' + ST['227'].outline.map(([x, l]) => px(view, x, l).map(n => n.toFixed(1)).join(',')).join('L') + 'Z'}
          fill="none" stroke={C.amber} strokeWidth={5} strokeLinejoin="round" filter="url(#glowSoft)" opacity={payoff} />}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        <Readout side="left" name="blocks" opacity={stackOp > 0.5 ? enter(s, t.four, 0.35) * (1 - enter(s, t.history, 0.4)) : 0}>
          {L.count[String(cur) as keyof typeof L.count]}</Readout>
        <Readout side="right" name="lean, in blocks" opacity={leanOn}>
          <span style={{ color: s >= t.sumNum && cur === 4 ? C.amber : C.text }}>{leanVal}</span>
          {gain && <div style={{ fontSize: 44, color: C.amber, opacity: enter(s, cur === 8 ? t.dQuarter : SEGS[i][0] + 0.6, 0.3) }}>{gain}</div>}
        </Readout>
        {/* the history line: a name and a year, set like a caption in a book */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 760, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic',
          fontSize: 64, color: C.text, textShadow: '0 2px 20px rgba(3,6,16,0.9)', opacity: enter(s, t.history + 0.2, 0.4) * exit(s, t.corbel, 0.3) }}>
          {L.johnson}<div style={{ fontStyle: 'normal', fontSize: 52, color: C.amber }}>{L.year}</div>
          <div style={{ fontSize: 46, color: C.textSoft, marginTop: 10 }}>{L.lire}</div></div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic',
          fontSize: 56, color: C.text, opacity: corbel * enter(s, t.atreus, 0.4) }}>
          {L.atreus}<div style={{ fontStyle: 'normal', fontSize: 42, color: C.amber }}>{L.atreusH}</div></div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1272, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic',
          fontSize: 38, color: C.textSoft, opacity: corbel * enter(s, t.corbel + 0.6, 0.4) }}>{L.corbel}</div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[...[0, 1, 2, 3].map(j => ({ at: t.slide + 0.15 + 0.5 * j, kind: 'whoosh' as const, volume: 0.14 })),
      { at: t.sumNum, kind: 'chime' }, { at: t.double, kind: 'pop', volume: 0.2 }, { at: t.again, kind: 'pop', volume: 0.2 },
      { at: t.always, kind: 'pop', volume: 0.2 }, { at: t.three, kind: 'whoosh', volume: 0.18 }]}>
    <Scene />
  </TeachShell>;
