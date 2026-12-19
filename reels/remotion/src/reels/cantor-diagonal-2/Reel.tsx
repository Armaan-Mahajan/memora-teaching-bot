// cantor-diagonal-2: "More decimals than whole numbers", and both go on forever. Cantor's diagonal, as a puzzle.
// A numbered list of decimals; read down the diagonal, change every digit (not 5 → 5, 5 → 4), and the new decimal differs
// from every row in its own digit. Add it as row one and the diagonal builds another. Cold open: the finished picture
// (shifted list, its diagonal, and the decimal it missed, glowing). Every digit and position from data.json (compute.py);
// every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, GlowDefs, Halo, SERIF, Solid, Stage3D, TeachShell, beats, coldOpen, enter, exit, lerp, move, plane, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 860, 92);              // one cell = 92 px: the list spans x 117–940, y 545–1294
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const L = D.labels; const N = D.N;
const rows = D.rows as number[][]; const NEW = D.new as number[]; const NEW2 = D.new2 as number[];
const t = {
  number: B.line('number'), row: B.word('number', 'row'), ask: B.line('ask'), guess: B.line('guess'), never: B.word('guess', 'never'),
  list: B.line('list'), forever: B.word('list', 'forever'), diag: B.line('diag'), rule: B.line('rule'), ruleFour: B.word('rule', 'four'),
  example: B.line('example'), ex1: B.word('example', 'five'), ex2: B.word('example', 'four'), newL: B.line('new'),
  check: B.line('check'), checkOne: B.word('check', 'one'), check2: B.line('check2'), every: B.word('check2', 'every'),
  missed: B.line('missed'), again: B.line('again'), moves: B.word('again', 'diagonal'), another: B.word('again', 'another'),
  any: B.line('any'), history: B.line('history'), real: B.line('real'), stops: B.word('real', 'stops'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
// the one 3D moment: late in the payoff line, once the answer is on screen and nothing is being read off the list
export const MOMENT = { at: t.payoff + 1.6, dur: Math.min(2.6, END_AT - 0.2 - (t.payoff + 1.6)) };
// the cold open: the payoff picture (the shifted list, its diagonal, the decimal it missed, glowing) under line 1
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.0);

const X = (j: number) => D.colX[j];
const slotY = (k: number) => 3 - k;          // slot 0 at the top
const TILE = 0.86;
const sq = (x: number, y: number, h = TILE / 2): [number, number][] => [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]];

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const tiles = enter(s, t.number, 0.5);
  const labelK = (i: number) => enter(s, t.row + 0.22 * i, 0.3);
  const digitK = (i: number) => enter(s, t.list + 0.14 * i, 0.35);
  const more = enter(s, t.guess, 0.4);
  const moreGlow = enter(s, t.forever, 0.3) * exit(s, t.diag + 0.3, 0.3);
  // the shift: the new decimal becomes row one, every row moves down, row seven drops off
  const shift = move(s, t.again + 0.2, 1.2);
  const diagK = (i: number) => enter(s, t.diag + 0.28 * i, 0.3) * (1 - enter(s, t.again + 0.2, 0.5));
  const diag2K = (j: number) => enter(s, t.moves + 0.2 * j, 0.3);
  // the new decimal's digits: the first two on the worked example, the rest down the 'new' line
  const newK = (i: number) => i === 0 ? enter(s, t.ex1, 0.3) : i === 1 ? enter(s, t.ex2, 0.3) : enter(s, t.newL + 0.25 * (i - 2), 0.3);
  const new2K = (i: number) => enter(s, t.another + 0.18 * i, 0.3);
  const rule = enter(s, t.rule, 0.35) * exit(s, t.ex1, 0.3);
  const ringK = (i: number) => (i === 0 ? enter(s, t.checkOne, 0.3) : enter(s, t.every + 0.15 * (i - 1), 0.3)) * exit(s, t.missed + 0.4, 0.4);
  const missedGlow = enter(s, t.missed, 0.5) * (1 - enter(s, t.again, 0.4));
  const payoffGlow = enter(s, t.any, 0.5) * (1 - 0.7 * enter(s, t.history, 0.4)) + 0.7 * enter(s, t.payoff, 0.6);
  // history and the real-world line set their names over the list, dimmed
  const hist = enter(s, t.history + 0.1, 0.4) * exit(s, t.real, 0.3);
  const real = enter(s, t.real + 0.1, 0.4) * exit(s, t.payoff, 0.3);
  const dim = 1 - 0.8 * hist - 0.7 * real;
  const prog = real;                          // the rows become programs on the real-world line
  const stopsK = enter(s, t.stops, 0.3) * exit(s, t.payoff, 0.3);

  // every row on screen: its digits, its y, its opacity, its diagonal column (or -1) and that cell's highlight
  type Row = { key: string; ds: number[]; y: number; op: number; dk: (j: number) => number; amberRow: number; dOn: (j: number) => number; label: string; labelOp: number };
  const list: Row[] = rows.map((ds, i) => ({
    key: 'r' + i, ds, y: slotY(i + shift), op: tiles * (i === N - 1 ? 1 - shift : 1) * dim, dk: digitK.bind(null, i) as () => number,
    amberRow: 0, label: L.rows[i], labelOp: labelK(i),
    dOn: (j: number) => (j === i ? diagK(i) : 0) + (j === i + 1 ? diag2K(j) : 0) }));
  const yNew = lerp(D.newY, slotY(0), shift);
  list.push({ key: 'new', ds: NEW, y: yNew, op: dim, dk: () => 1, amberRow: 1 - shift, label: L.newRow, labelOp: enter(s, t.ex1, 0.3),
    dOn: (j: number) => (j === 0 ? diag2K(0) : 0) });
  const new2On = enter(s, t.another, 0.3);
  const xOff = (key: string) => key === 'new' ? 0.6 * Math.sin(Math.PI * shift) : 0;   // the new row swings out as it climbs

  return (
    <AbsoluteFill>
      <Halo x={P.x(0.5)} y={P.y(D.newY + 1.2)} r={380} color={C.amber} opacity={0.8 * missedGlow * flat} />
      <Halo x={P.x(0.5)} y={P.y(D.newY + 1.2)} r={380} color={C.amber} opacity={0.85 * Math.min(1, payoffGlow) * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {list.map(r => r.ds.map((_, j) => {
          const isNewDigit = r.key === 'new';
          const shown = isNewDigit ? newK(j) : 1;
          const amber = r.dOn(j) > 0.5 || (isNewDigit && r.amberRow > 0.5);
          return <Solid key={r.key + j} pts={sq(X(j) + xOff(r.key), r.y)} color={amber ? C.amber : C.blue} depth={24}
            z={isNewDigit ? 0.25 : 0} opacity={Math.min(1, r.op * (isNewDigit ? Math.max(shown, 0) : 1))} />; }))}
        {NEW2.map((_, j) => <Solid key={'n2' + j} pts={sq(X(j), D.newY)} color={C.amber} depth={24} opacity={new2K(j) * dim} />)}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {list.map(r => <g key={r.key} opacity={Math.min(1, r.op)}>
          {/* row label, "0." and the digits */}
          <text x={P.x(D.labelX) + 10 * xOff(r.key)} y={P.y(r.y) + 16} textAnchor="middle" fontFamily={FONT} fontSize={40} fontWeight={700}
            fill={r.key === 'new' ? C.amber : prog > 0.5 ? C.violetL : C.muted} opacity={r.labelOp}>
            {r.key !== 'new' && prog > 0.5 ? L.programs[Number(r.key.slice(1))] : r.label}</text>
          <text x={P.x(D.pointX + xOff(r.key))} y={P.y(r.y) + 19} textAnchor="middle" fontFamily={FONT} fontSize={52} fontWeight={700}
            fill={C.text} opacity={r.key === 'new' ? newK(0) : r.dk(0)}>0.</text>
          {r.ds.map((d, j) => { const amber = r.dOn(j) > 0.5 || (r.key === 'new' && r.amberRow > 0.5);
            return <text key={j} x={P.x(X(j) + xOff(r.key))} y={P.y(r.y) + 19} textAnchor="middle" fontFamily={FONT} fontSize={54} fontWeight={800}
              fill={amber ? '#1a1205' : C.text} opacity={r.key === 'new' ? newK(j) : r.dk(j)}>{d}</text>; })}
          <text x={P.x(D.moreX + xOff(r.key))} y={P.y(r.y) + 16} textAnchor="middle" fontFamily={FONT} fontSize={52} fontWeight={800}
            fill={moreGlow > 0.05 ? C.amber : C.muted} opacity={r.key === 'new' ? newK(N - 1) : more}>…</text>
        </g>)}
        {/* the rows never run out */}
        <text x={P.x(D.labelX)} y={P.y(slotY(N - 1) - 0.75) + 10} textAnchor="middle" fontFamily={FONT} fontSize={44} fontWeight={800}
          fill={C.muted} opacity={more * (1 - shift) * dim}>⋮</text>
        {/* the rule, in the empty slot under the list */}
        <text x={P.x(-0.9)} y={P.y(D.newY) + 16} textAnchor="middle" fontFamily={FONT} fontSize={46} fontWeight={800} fill={C.text}
          opacity={rule}>{L.rule[0]}</text>
        <text x={P.x(2.6)} y={P.y(D.newY) + 16} textAnchor="middle" fontFamily={FONT} fontSize={46} fontWeight={800} fill={C.amber}
          opacity={rule * enter(s, t.ruleFour - 0.6, 0.3)}>{L.rule[1]}</text>
        {/* red rings: the new decimal and each row disagree at that row's own digit */}
        {rows.map((_, i) => <g key={'ring' + i} opacity={ringK(i)}>
          <rect x={P.x(X(i)) - 46} y={P.y(slotY(i)) - 46} width={92} height={92} rx={12} fill="none" stroke={C.red} strokeWidth={8} />
          <rect x={P.x(X(i)) - 46} y={P.y(D.newY) - 46} width={92} height={92} rx={12} fill="none" stroke={C.red} strokeWidth={8} />
        </g>)}
        <text x={P.x(X(0))} y={P.y(D.newY) - 62} textAnchor="middle" fontFamily={FONT} fontSize={48} fontWeight={800} fill={C.red}
          opacity={ringK(0) * (1 - enter(s, t.every, 0.3))}>{L.ne}</text>
        {/* the new diagonal's decimal, after the shift */}
        <text x={P.x(D.labelX)} y={P.y(D.newY) + 16} textAnchor="middle" fontFamily={FONT} fontSize={40} fontWeight={700} fill={C.amber}
          opacity={new2On * dim}>{L.newRow}</text>
        <text x={P.x(D.pointX)} y={P.y(D.newY) + 19} textAnchor="middle" fontFamily={FONT} fontSize={52} fontWeight={700} fill={C.text}
          opacity={new2K(0) * dim}>0.</text>
        {NEW2.map((d, j) => <text key={'d2' + j} x={P.x(X(j))} y={P.y(D.newY) + 19} textAnchor="middle" fontFamily={FONT} fontSize={54}
          fontWeight={800} fill="#1a1205" opacity={new2K(j) * dim}>{d}</text>)}
        <text x={P.x(D.moreX)} y={P.y(D.newY) + 16} textAnchor="middle" fontFamily={FONT} fontSize={52} fontWeight={800} fill={C.amber}
          opacity={new2K(N - 1) * dim}>…</text>
        {/* the real-world line: does each program ever stop? */}
        <text x={P.x(D.labelX)} y={P.y(slotY(0) + 0.72)} textAnchor="middle" fontFamily={FONT} fontSize={32} fontWeight={800} fill={C.violetL}
          opacity={stopsK}>{L.stops}</text>
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        {/* names and years, set like a caption in a book, over the dimmed list */}
        {[[hist, L.cantor, L.cantorYear], [real, L.turing, L.turingYear]].map(([k, name, year], i) =>
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: P.cy - 70, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic',
            fontSize: 84, color: C.text, textShadow: '0 2px 24px rgba(3,6,16,0.95)', opacity: k as number }}>
            {name}<div style={{ fontStyle: 'normal', fontSize: 68, color: C.amber }}>{year}</div></div>)}
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.diag, kind: 'whoosh', volume: 0.16 }, { at: t.ex1, kind: 'tick' }, { at: t.ex2, kind: 'tick' },
      { at: t.checkOne, kind: 'pop', volume: 0.2 }, { at: t.missed, kind: 'chime' }, { at: t.again + 0.2, kind: 'whoosh', volume: 0.16 }]}>
    <Scene />
  </TeachShell>;
