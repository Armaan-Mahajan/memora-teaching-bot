// euler-identity-walk: start at 1, take n equal steps (each × (1 + iπ/n)); as n grows the walk bends into a half circle
// that ends on −1. Every position and label comes from data.json (computed and checked by compute.py); beats from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arc, C, Dot, FONT, GlowDefs, Label, Path, TeachShell, Tex, beats, enter, exit, lerp, move, plane } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(770, 1030, 200);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  one: B.word('start', 'one'), take: B.word('start', 'take'), four: B.line('four'), ten: B.line('ten'), closer: B.word('ten', 'closer'),
  hun: B.line('hun'), thou: B.word('hun', 'thousand'), land: B.line('land'), half: B.word('land', 'half'), minus: B.word('land', 'minus'),
  step: B.line('step'), turn: B.line('turn'), pi: B.word('turn', 'pi'), stretch: B.line('stretch'), close: B.line('close'),
};
export const REVEAL_AT = t.close;

// each walk: when it starts and how long it takes (from the voice); the walker moves at one steady pace overall
const WALKS: { n: number; at: number; dur: number }[] = [
  { n: 4, at: t.take, dur: Math.max(0.7, Math.min(1.6, t.four - t.take)) },
  { n: 10, at: t.ten, dur: 1.3 },
  { n: 100, at: t.hun, dur: 1.1 },
  { n: 1000, at: t.thou, dur: 1.2 },
];
const walkOf = (n: number) => WALKS.find(w => w.n === n)!;
const walkPts = (n: number) => (D.walks as Record<string, number[][]>)[String(n)];
/** how far along a walk (0..1) at time s */
const prog = (n: number, s: number) => move(s, walkOf(n).at, walkOf(n).dur);
/** the polyline walked so far, ending at the walker's exact position */
const partial = (n: number, p: number): number[][] => {
  const pts = walkPts(n), f = p * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i;
  const cur = [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)];
  return [...pts.slice(0, i + 1), cur]; };
const endOf = (n: number) => walkPts(n)[walkPts(n).length - 1] as [number, number];
const done = (n: number) => walkOf(n).at + walkOf(n).dur;
const COLS: Record<number, string> = { 4: C.blueL, 10: C.blueL, 100: C.blueL, 1000: C.amber };

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const planeIn = enter(s, 0.1, 0.8);
  const active = WALKS.filter(w => s >= w.at).slice(-1)[0]?.n;
  const finalIn = enter(s, t.land, 0.5);
  const turnArc = move(s, t.turn + 0.2, 1.2);
  const outAll = exit(s, t.close + 0.6, 0.5);
  const walker = (() => { const n = active ?? 4; const p = partial(n, prog(n, s)); return p[p.length - 1] as [number, number]; })();
  // the earlier walks fade back as the next starts; the last walk turns amber when it bends into the half circle
  const older = (n: number) => 1 - 0.65 * enter(s, WALKS[WALKS.findIndex(w => w.n === n) + 1]?.at ?? 1e9, 0.4);
  const steps = (n: number) => walkPts(n);
  return <TeachShell vo={vo} title="Where does *e* to the *iπ* land?" reveal={{ at: REVEAL_AT, text: 'The limit of the walk is *−1*' }} endAt={END_AT}>
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        <g opacity={planeIn}>
          {[-2, -1, 0, 1].map(v => <line key={'v' + v} x1={P.x(v)} y1={P.y(2)} x2={P.x(v)} y2={P.y(-0.8)} stroke={v === 0 ? C.gridAxis : C.grid} strokeWidth={v === 0 ? 3 : 2} />)}
          {[-0.5, 0, 0.5, 1, 1.5, 2].map(v => <line key={'h' + v} x1={P.x(-2.6)} y1={P.y(v)} x2={P.x(1.4)} y2={P.y(v)} stroke={v === 0 ? C.gridAxis : C.grid} strokeWidth={v === 0 ? 3 : 2} />)}
        </g>
        {/* the half circle the walk bends into */}
        <Path P={P} pts={D.circle} color={C.faint} width={4} dashed reveal={finalIn} opacity={0.9} />
        {WALKS.map(w => <Path key={w.n} P={P} pts={partial(w.n, prog(w.n, s))} color={w.n === 1000 ? C.amber : COLS[w.n]} width={w.n >= 100 ? 7 : 6}
          opacity={s >= w.at ? (w.n === 1000 ? 1 : older(w.n)) : 0} />)}
        {/* the corners of the short walks, so the steps can be counted */}
        {[4, 10].map(n => steps(n).map(([x, y], k) => <Dot key={n + '-' + k} P={P} at={[x, y]} color={C.blueL} r={7}
          opacity={s >= walkOf(n).at && k / (steps(n).length - 1) <= prog(n, s) + 1e-6 ? older(n) : 0} />))}
        {/* half-turn arc on the unit circle */}
        <Arc P={P} rad={1} a0={0} a1={Math.PI * turnArc} color={C.violetL} width={7} opacity={s >= t.turn ? outAll : 0} />
        <Dot P={P} at={D.pos.one as [number, number]} color={C.faint} r={9} opacity={enter(s, 0.3, 0.3)} />
        <Dot P={P} at={walker} color={C.text} r={14} opacity={enter(s, t.take, 0.2) * (1 - enter(s, t.step - 0.3, 0.4))} />
        {/* where each walk ended */}
        {WALKS.map(w => <Dot key={'e' + w.n} P={P} at={endOf(w.n)} color={w.n === 1000 ? C.amber : C.blueL} r={w.n === 1000 ? 13 : 11}
          opacity={enter(s, done(w.n), 0.25) * (w.n === 1000 ? 1 : older(w.n))} />)}
      </svg>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <Label P={P} at={D.pos.one as [number, number]} dx={0} dy={52} color={C.textSoft} opacity={enter(s, t.one, 0.3)}>{D.labels.one}</Label>
        <Label P={P} at={D.pos.minusOne as [number, number]} dx={0} dy={52} color={C.amber} opacity={enter(s, t.minus, 0.3)}>{D.labels.minusOne}</Label>
        <Label P={P} at={D.pos.top as [number, number]} dx={-44} dy={-8} color={C.violetL} size={52} opacity={enter(s, t.pi + 0.3, 0.3) * (s >= t.turn ? outAll : 0)}>{D.labels.pi}</Label>
        {[4, 10].map(n => <Label key={n} P={P} at={endOf(n) as [number, number]} dx={n === 4 ? -10 : -10} dy={n === 4 ? -34 : 62} size={34} color={C.blueL}
          opacity={enter(s, Math.max(n === 4 ? t.four : t.closer, done(n)), 0.3) * older(n)}>{D.labels.end[String(n)]}</Label>)}
      </svg>
      {/* what each walk is called, and where it ended */}
      {WALKS.map(w => { const last = w.n === 1000; const next = WALKS[WALKS.findIndex(x => x.n === w.n) + 1]?.at ?? t.step;
        const on = enter(s, w.at, 0.25) * (1 - enter(s, next - 0.1, 0.25));
        return <div key={w.n} style={{ position: 'absolute', left: 0, right: 0, top: 1215, textAlign: 'center', fontFamily: FONT, fontSize: 44, fontWeight: 800,
          color: COLS[w.n], opacity: on * (last ? 1 - enter(s, t.step - 0.1, 0.25) : 1) }}>
          {`n = ${w.n}`}<span style={{ color: C.muted, fontWeight: 600 }}>{'   ends at   '}</span>{D.labels.end[String(w.n)]}</div>; })}
      {/* each step is a multiplication */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1185, textAlign: 'center', opacity: enter(s, t.step, 0.4) * (1 - enter(s, t.close - 0.1, 0.3)),
        transform: 'translateY(-50%)' }}>
        <Tex tex={String.raw`\times\left(1+\frac{i\pi}{n}\right)`} color={C.blueL} size={72} /></div>
      {/* the stretch */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1250, textAlign: 'center', fontFamily: FONT, fontSize: 40, fontWeight: 700, color: C.textSoft,
        opacity: enter(s, t.stretch + 0.9, 0.4) * (1 - enter(s, t.close - 0.1, 0.3)) }}>
        {`n = ${WALKS[3].n}  ·  `}<span style={{ color: C.amber }}>{D.labels.off}</span>{' off the circle'}</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1215, textAlign: 'center', opacity: enter(s, t.close, 0.4), transform: 'translateY(-50%)' }}>
        <Tex tex={String.raw`e^{i\pi}=-1`} color={C.amber} size={84} /></div>
    </AbsoluteFill>
  </TeachShell>; };
