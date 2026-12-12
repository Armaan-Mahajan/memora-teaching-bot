// point-nine-repeating-2: "0.999… is exactly 1". A bar from 0 to 1 fills with nines; each zoom into the amber gap shows
// the same picture again (nine tenths of what's left). Then why: whatever gap you name, enough nines get under it, so
// the gap can only be zero; a third times three; Euler, 1770; a calculator running out of screen.
// Cold open: the full bar, no gap, "= 1" (the payoff picture), then the reel rewinds and fills it.
// Every number and label comes from data.json (exact fractions in compute.py); every beat from the voice. Bar positions
// are kept as distances from 1, so the deepest zoom (a ten-billionth) stays exact.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, Halo, SERIF, Solid, Stage3D, TeachShell, beats, coldOpen, easeInOut, enter, lerp, plane, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 1000, 100);           // the 3D stage in px/100; the bar runs x 120–960, y 910–1090
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;
const L = D.labels;
const X0 = 120, X1 = 960, W = X1 - X0, YC = 1000, HH = 90;   // the bar (px), drawing only

const t = {
  fill: B.line('fill'), zoom: B.word('zoom', 'zoom'), zoomNine: B.word('zoom', 'nine'), again1: B.word('again', 'again', 1),
  again2: B.word('again', 'again', 2), each: B.line('each'), eachZoom: B.word('each', 'zoom'), gapW: B.word('each', 'gap'),
  example: B.line('example'), one: B.word('example', 'one'), two: B.word('example', 'two'), three: B.word('example', 'three'),
  ask: B.line('ask'), pick: B.line('pick'), million: B.word('pick', 'millionth'), beat: B.line('beat'), seven: B.word('beat', 'seven'),
  any: B.line('any'), smaller: B.word('any', 'smaller'), ten: B.word('any', 'ten'), only: B.line('only'), zero: B.word('only', 'zero'),
  third: B.line('third'), thirdW: B.word('third', 'third'), times: B.line('times'), timesW: B.word('times', 'times'),
  oneW: B.word('times', 'one'), history: B.line('history'), calc: B.line('calc'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.9);
// the one 3D moment: late in the payoff line, after the cold-open picture time; nothing is read off the bar then
export const MOMENT = { at: t.payoff + 1.4, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 1.4)) };

/** a value that moves through [at, target, dur] steps, eased; holds between them */
type Step = [number, number, number];
const track = (s: number, init: number, steps: Step[]) => {
  let v = init;
  for (const [at, target, dur] of steps) {
    if (s < at) break;
    const k = (s - at) / dur;
    if (k < 1) return lerp(v, target, easeInOut(k));
    v = target; }
  return v; };
// zoom level z: the bar shows gaps from 0 to 10^-z (the left end is 1 − 10^-z)
const ZOOM: Step[] = [[t.zoom, 1, 0.8], [t.again1, 2, 0.6], [t.again2, 3, 0.6], [t.eachZoom, 4, 0.6], [t.example, 0, 0.8],
  [t.pick + 0.2, 5, 1.0], [t.smaller, 8, 0.9], [t.only, 0, 1.0]];
// nines filled f: the gap is 10^-f
const FILL: Step[] = [[t.fill, 1, 0.8], [t.zoomNine, 2, 0.6], [t.again1 + 0.6, 3, 0.5], [t.again2 + 0.6, 4, 0.5],
  [t.eachZoom + 0.6, 5, 0.5], [t.seven, D.seven, 0.8], [t.ten - 0.1, D.ten, 0.6]];

const box = (x0: number, x1: number, y0: number, y1: number): Pt[] =>
  [[(x0 - 540) / 100, (1000 - y1) / 100], [(x1 - 540) / 100, (1000 - y1) / 100], [(x1 - 540) / 100, (1000 - y0) / 100], [(x0 - 540) / 100, (1000 - y0) / 100]];

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number; color?: string }> = ({ side, name, children, opacity, color = C.text }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 54, fontWeight: 800, letterSpacing: -1.2, color, lineHeight: 1.1, textShadow: '0 2px 16px rgba(3,6,16,0.95)' }}>{children}</div>
  </div>;
const Txt: React.FC<{ x: number; y: number; size?: number; color?: string; opacity: number; children: React.ReactNode; serif?: boolean }> =
  ({ x, y, size = 44, color = C.text, opacity, children, serif }) =>
  <div style={{ position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', opacity, fontSize: size, fontWeight: serif ? 500 : 800,
    fontFamily: serif ? SERIF : undefined, color, letterSpacing: serif ? 0 : -1, whiteSpace: 'nowrap', textShadow: '0 2px 16px rgba(3,6,16,0.95)' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const z = track(s, 0, ZOOM), f = track(s, 0, FILL);
  const Dw = Math.pow(10, -z);                                   // the window: gaps 0 … Dw
  const full = enter(s, t.zero, 0.9);                            // the gap closes: zero
  const dFill = Math.pow(10, -f) * (1 - full);
  const px = (d: number) => Math.min(X1, Math.max(X0, X0 + W * (1 - d / Dw)));
  const started = enter(s, t.fill - 0.4, 0.4);
  const thirds = enter(s, t.third, 0.5) * (1 - enter(s, t.payoff, 0.5));
  const nineOp = 1 - thirds;
  const payoff = enter(s, t.payoff, 0.6);
  // the nines, one segment per digit, alternating colour; then the amber gap
  const segs: React.ReactNode[] = [];
  for (let k = 1; k <= Math.ceil(f) + (full > 0 ? 6 : 0); k++) {
    const a = px(Math.pow(10, -(k - 1))), b = px(Math.max(Math.pow(10, -k), dFill));
    if (b - a > 0.5) segs.push(<Solid key={k} pts={box(a, b, YC - HH, YC + HH)} color={k % 2 ? C.blueL : C.violetL} depth={60} opacity={nineOp} />); }
  const gx = px(dFill);
  // the thirds: one, then three of them, edge to edge
  const third = (i: number) => enter(s, i === 0 ? t.thirdW : t.timesW + 0.35 * (i - 1), 0.5);
  // labels and readouts
  const idx = Math.max(0, Math.min(D.nmax, Math.round(f)));
  const near = 1 - Math.min(1, Math.abs(z - Math.round(z)) * 4);   // the left-end label shows when the zoom has settled
  const readNum = enter(s, t.fill, 0.3) * (1 - thirds) * (1 - enter(s, t.payoff, 0.4));
  const rows = [t.one, t.two, t.three].map(w => enter(s, w, 0.3) * (1 - enter(s, t.ask, 0.4)));
  const q = enter(s, t.ask + 0.3, 0.3) * (1 - enter(s, t.pick, 0.3));
  const target = s < t.smaller ? D.targets.million : D.targets.billion;
  const tOn = enter(s, t.million, 0.35) * (1 - enter(s, t.only, 0.4));
  const tw = Math.min(W, W * target / Dw);
  const euler = enter(s, t.history + 0.2, 0.4) * (1 - enter(s, t.calc, 0.3));
  const calc = enter(s, t.calc, 0.4) * (1 - enter(s, t.payoff, 0.4));

  return (
    <AbsoluteFill>
      <Halo x={X1} y={YC} r={180 + 300 * Math.max(full * (1 - thirds), payoff)} color={C.amber} opacity={(0.55 + 0.45 * payoff) * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {segs}
        {X1 - gx > 0.5 && <Solid pts={box(gx, X1, YC - HH, YC + HH)} color={C.amber} depth={60} opacity={nineOp * started} />}
        {[0, 1, 2].map(i => { const a = X0 + W * i / 3, b = X0 + W * (i + 1) / 3, k = third(i);
          return k > 0 && <Solid key={'t' + i} pts={box(a, lerp(a, b, k), YC - HH, YC + HH)} color={i % 2 ? C.blueL : C.violetL} depth={60} opacity={thirds} />; })}
        {/* the gap to beat, as a white bar over the right end */}
        <Solid pts={box(X1 - tw, X1, YC - HH - 46, YC - HH - 26)} color={C.text} depth={30} opacity={tOn * flat} />
        {/* the calculator's screen */}
        <Solid pts={box(200, 880, 640, 820)} color={C.faint} depth={40} opacity={calc} />
      </Stage3D>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        <Readout side="left" name="number" opacity={readNum} color={C.blueL}>{full > 0.5 ? L.ell : D.num[idx]}</Readout>
        <Readout side="right" name="gap" opacity={readNum} color={C.amber}>{full > 0.5 ? L.gapZero : D.gap[idx]}</Readout>
        <Readout side="left" name="a third" opacity={thirds * (1 - enter(s, t.history, 0.4))} color={C.violetL}>
          {L.third} = {L.thirdDec}
          <div style={{ color: C.text, opacity: enter(s, t.timesW, 0.3) }}>{L.times} = {L.nineDec}</div>
          <div style={{ color: C.amber, opacity: enter(s, t.oneW, 0.3) }}>{L.eq}</div>
        </Readout>
        <Readout side="left" name="the sum" opacity={payoff} color={C.amber}>{L.ell} {L.eq}</Readout>
        {/* the ends of the bar */}
        <Txt x={X0} y={YC + HH + 50} size={40} color={C.muted} opacity={started * nineOp * near}>{D.left[Math.max(0, Math.min(D.nmax, Math.round(z)))]}</Txt>
        <Txt x={X1} y={YC + HH + 50} size={40} color={C.muted} opacity={started}>{L.one}</Txt>
        {/* one nine, two, three: the gaps */}
        {L.rows.map(([n, g], i) => <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: 640 + 76 * i, textAlign: 'center', opacity: rows[i],
          fontSize: 54, fontWeight: 800, letterSpacing: -1, textShadow: '0 2px 16px rgba(3,6,16,0.95)' }}>
          <span style={{ color: C.blueL }}>{n}</span><span style={{ color: C.muted }}>  →  </span><span style={{ color: C.amber }}>{g}</span></div>)}
        <Txt x={X1} y={YC - HH - 60} size={72} color={C.amber} opacity={q}>{L.q}</Txt>
        <Txt x={X1 - 170} y={YC - HH - 100} size={44} color={C.text} opacity={tOn}>{s < t.smaller ? L.million : L.billion}</Txt>
        <Txt x={540} y={730} size={110} color={C.text} opacity={calc}>{L.calc}</Txt>
        <Txt x={540} y={700} size={68} serif color={C.text} opacity={euler}>{L.euler}</Txt>
        <Txt x={540} y={780} size={54} color={C.amber} opacity={euler}>{L.year}</Txt>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[...ZOOM.map(([at]) => ({ at, kind: 'whoosh' as const, volume: 0.14 })), { at: t.zero, kind: 'chime' }, { at: t.oneW, kind: 'chime', volume: 0.3 }]}>
    <Scene />
  </TeachShell>;
