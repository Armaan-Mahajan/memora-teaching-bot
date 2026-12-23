// galton-board-2: a thousand balls bounce at random and still fill a line computed before any of them fell.
// The board, every toss, every flight and every bar come from data.json (compute.py); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, GlowDefs, Halo, Path, SERIF, Solid, Stage3D, TeachShell, Tube, beats, coldOpen, enter, exit, flatCam, momentK, plane, useMoment } from '../../kit';
import type { Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 1300, 84);             // one bin = 84 px, the floor of the bins at y 1300
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  drop: B.line('drop'), pour: B.line('pour'), result: B.line('result'), resultEnd: B.lineEnd('result'), law: B.line('law'), one: B.line('one'), oneEnd: B.lineEnd('one'),
  small: B.line('small'), left: B.line('left'), oneRoute: B.word('left', 'one'), middle: B.line('middle'), midEnd: B.lineEnd('middle'), six: B.word('middle', 'six'),
  routes: B.line('routes'), sixteen: B.word('routes', 'sixteen'), average: B.line('average'), grow: B.line('grow'), growEnd: B.lineEnd('grow'), name: B.line('name'),
  again: B.line('again'), fresh: B.word('again', 'new'), againEnd: B.lineEnd('again'), history: B.line('history'), height: B.line('height'),
  spots: B.word('height', 'over'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
// the one 3D moment: the payoff, once the finished board and its curve have been seen flat
export const MOMENT = { at: t.payoff + 1.4, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 1.4)) };
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.9);

const px = (n: number) => n / P.unit;
const FRONT = px(34);                       // balls, trails and the curve run in front of the bars (z)
type Run = { balls: [number, number, number, string][]; counts: number[]; end: number };
const RUNS = D.runs as unknown as Run[];
// each pour plays back at one constant rate, set so the last ball lands on a beat
const POURS = [{ from: t.drop + 0.1, to: t.resultEnd - 0.2 }, { from: t.fresh - 0.2, to: t.history + 2.6 }];
const simT = (i: number, s: number) => ((s - POURS[i].from) / (POURS[i].to - POURS[i].from)) * RUNS[i].end;
const contact = (r: number) => D.pegTop - r * D.rowH + D.rp + D.rb;

/** the ideal ball's position, from compute.py's constants: let go, one toss per peg, free fall in between */
const ballAt = (bits: string, u: number, floor: number): Pt => {
  if (u <= D.t0) return [0, contact(0) + D.fall0 - (D.g * u * u) / 2];
  const r = Math.min(D.rows - 1, Math.floor(u - D.t0)), v = u - D.t0 - r;
  let x = 0; for (let i = 0; i < r; i++) x += bits[i] === '1' ? 0.5 : -0.5;
  return [x + (bits[r] === '1' ? 0.5 : -0.5) * Math.min(1, v), Math.max(floor, contact(r) + D.v * v - (D.g * v * v) / 2)]; };
const pour = (i: number, s: number) => {
  const T = simT(i, s), counts = Array(D.rows + 1).fill(0) as number[]; const air: Pt[] = [];
  for (const [at, land, bin, bits] of RUNS[i].balls) {
    if (T >= land) counts[bin]++; else if (T >= at) air.push(ballAt(bits, T - at, 0)); }
  return { counts, air, landed: counts.reduce((a, b) => a + b, 0) }; };

const box = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const disc = (x: number, y: number, r: number): Pt[] => Array.from({ length: 16 }, (_, k) => [x + r * Math.cos((k * Math.PI) / 8), y + r * Math.sin((k * Math.PI) / 8)] as Pt);
const BIG_PEGS = (D.pegs as Pt[]).map(([x, y]) => disc(x, y, D.rp));
const SMALL = D.small; const SMALL_PEGS = (SMALL.pegs as Pt[]).map(([x, y]) => disc(x, y, SMALL.rp));
const BOARD = box(-5.65, 5.65, -0.06, 8.9);
const PANEL = '#1b3a86';
const partial = (path: number[][], k: number): V3[] => { const n = Math.min(path.length - 1, Math.max(0, k * (path.length - 1))); const i = Math.floor(n), f = n - i;
  const pts = path.slice(0, i + 1).map(([x, y]) => [x, y, FRONT] as V3);
  if (f > 1e-3) pts.push([path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f, FRONT]); return pts; };

// when each of the sixteen routes runs: the far-left one, then the middle six, then the rest together
const ROUTE_DUR = 1.1;
const mids = SMALL.routes.filter(r => r.bin === 2).map(r => r.bits), rest = SMALL.routes.filter(r => r.bin !== 2 && r.bin !== 0).map(r => r.bits);
const midGap = Math.max(0.3, (t.midEnd - 0.35 - ROUTE_DUR - (t.middle + 0.2)) / (mids.length - 1));
const routeAt = (bits: string, bin: number) => bin === 0 ? t.left + 0.5 : bin === 2 ? t.middle + 0.2 + midGap * mids.indexOf(bits) : t.routes + 0.12 * rest.indexOf(bits);

// the flat camera, stepping back during the 3D moment so the whole board stays in the stage (identical to 'flat' otherwise)
const camFn = (s: number) => { const c = flatCam(P, s), k = momentK(s, MOMENT, END_AT); return { ...c, dist: c.dist * (1 + 0.3 * k) }; };

const SFX: Sfx[] = [
  { at: POURS[0].from, kind: 'whoosh', volume: 0.16 }, { at: t.law + 0.3, kind: 'chime', volume: 0.22 },
  { at: routeAt(SMALL.routes[0].bits, 0) + ROUTE_DUR, kind: 'pop', volume: 0.25 },
  ...mids.map(b => ({ at: routeAt(b, 2) + ROUTE_DUR, kind: 'tick' as const, volume: 0.22 })),
  { at: POURS[1].from, kind: 'whoosh', volume: 0.16 }, { at: t.payoff, kind: 'chime', volume: 0.25 }];

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number; color?: string }> = ({ side, name, children, opacity, color = C.text }) =>
  <div style={{ position: 'absolute', top: 568, [side]: 92, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.textSoft }}>{name}</div>
    <div style={{ fontSize: 60, fontWeight: 800, letterSpacing: -1.5, color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{children}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  // which picture is up: the ten-row board, the four-row board, the growing bars, the people
  const big = s < t.small || (s >= t.again && s < t.height) || s >= t.payoff;
  const bigIn = s < t.small ? 1 : s < t.height ? enter(s, t.again, 0.35) : enter(s, t.payoff, 0.35);
  const small = s >= t.small && s < t.grow, growing = s >= t.grow && s < t.again, tall = s >= t.height && s < t.payoff;

  const run = s < t.again ? 0 : 1;
  const { counts, air, landed } = big ? pour(run, s) : { counts: [], air: [] as Pt[], landed: 0 };
  const solo = big && s >= t.one && s < t.small;
  const soloK = (s - (t.one + 0.5)) / (t.oneEnd - 0.2 - (t.one + 0.5));
  const lead = enter(s, t.history, 0.3) * (s < t.height ? 1 : 0);
  const pileOp = solo ? 1 - 0.82 * enter(s, t.one, 0.3) : 1;
  const lineOn = !big ? 0 : s < t.small ? enter(s, t.law + 0.15, 0.9) * (1 - enter(s, t.one, 0.3)) : s < t.height ? enter(s, t.again + 0.5, 0.9) : 1;
  const lineOp = s < t.law ? 0 : solo ? exit(s, t.one + 0.3, 0.3) : 1;
  const payoff = enter(s, t.payoff, 0.5);

  const smallIn = enter(s, t.small, 0.35);
  const routeK = SMALL.routes.map(r => (s - routeAt(r.bits, r.bin)) / ROUTE_DUR);
  const avg = enter(s, t.average, 0.35);
  const landedIn = SMALL.counts.map((_, k) => SMALL.routes.filter((r, i) => r.bin === k && routeK[i] >= 1).length);

  const stepAt = (i: number) => t.grow + ((t.growEnd - 0.5 - t.grow) * i) / (D.grow.length - 1);
  const gi = Math.max(0, D.grow.reduce((a, _, i) => (s >= stepAt(i) ? i : a), 0)); const G = D.grow[gi];
  const bellK = enter(s, t.name - 0.1, 0.8);

  return (
    <AbsoluteFill>
      <Halo x={540} y={1130} r={520} color={C.amber} opacity={0.8 * payoff * flat} />
      <Stage3D P={P} cam={camFn} moment={MOMENT} end={END_AT}>
        {big && <>
          <Solid pts={BOARD} color={PANEL} depth={24} z={-px(46)} opacity={bigIn} />
          {BIG_PEGS.map((p, i) => <Solid key={i} pts={p} color={C.textSoft} depth={56} bevel={2} opacity={bigIn * (1 - 0.7 * lead)} />)}
          {counts.map((n, k) => n > 0 && <Solid key={k} pts={box(k - 5 - 0.47, k - 5 + 0.47, 0, Math.max(0.03, n * D.ub))} color={lead > 0.5 ? C.muted : C.blueL}
            depth={50} bevel={2} opacity={pileOp * bigIn} />)}
          {!solo && air.map(([x, y], i) => <Ball key={i} at={[x, y, FRONT]} r={D.rb * P.unit} color={lead > 0.5 ? C.muted : C.text} />)}
          {solo && soloK > 0 && <>
            <Tube path={partial(D.solo.path, Math.min(1, soloK))} r={7} color={C.amber} />
            <Ball at={partial(D.solo.path, Math.min(1, soloK)).slice(-1)[0]} r={22} color={C.amber} /></>}
          {lineOn > 0.02 && lineOp > 0 && <Tube path={partial(D.line, lineOn)} r={7} color={C.amber} opacity={lineOp} />}
        </>}
        {small && <>
          <Solid pts={BOARD} color={PANEL} depth={24} z={-px(46)} />
          {SMALL_PEGS.map((p, i) => <Solid key={i} pts={p} color={C.textSoft} depth={56} bevel={3} opacity={smallIn} />)}
          {SMALL.routes.map((r, i) => { const k = routeK[i]; if (k <= 0) return null;
            const p = partial(r.path, Math.min(1, k)); const col = r.bin === 2 ? C.violetL : r.bin === 0 ? C.amber : C.blueL;
            // a trail stays bright while its ball falls, then settles back; the far-left one holds through its line
            const hold = r.bin === 0 ? exit(s, t.middle + 0.3, 0.3) : r.bin === 2 ? Math.max(0.35, 1 - 0.65 * enter(s, routeAt(r.bits, 2) + ROUTE_DUR, 0.3)) * exit(s, t.routes + 0.3, 0.3) : exit(s, routeAt(r.bits, r.bin) + ROUTE_DUR + 0.3, 0.3);
            const dim = avg * (r.bin === 2 || r.bin === 0 || r.bin === 4 ? 0 : 0.75);
            return <React.Fragment key={r.bits}>
              {hold > 0.01 && <Tube path={p} r={8} color={col} opacity={hold} />}
              <Ball at={p[p.length - 1]} r={SMALL.rb * P.unit} color={avg > 0 && r.bin === 4 ? C.amber : col} opacity={1 - dim} />
            </React.Fragment>; })}
        </>}
        {growing && <>
          {G.bars.map(([x, h], i) => <Solid key={`${G.n}-${i}`} pts={box(x - G.w * 0.47, x + G.w * 0.47, 0, Math.max(0.03, h))} color={C.blueL} depth={50} bevel={2} />)}
          {bellK > 0.02 && <Tube path={partial(D.bell, bellK)} r={9} color={C.amber} />}
        </>}
        {tall && <>
          <Solid pts={[...(D.hump as Pt[]), [D.hump[D.hump.length - 1][0], D.humpBase], [D.hump[0][0], D.humpBase]].reverse() as Pt[]} color={C.blueL} depth={40} opacity={enter(s, t.height, 0.4)} />
          <Tube path={partial(D.hump, enter(s, t.height + 0.3, 1))} r={8} color={C.amber} />
          {D.people.map((p, i) => { const o = enter(s, t.height + 0.1 * i, 0.35); return <React.Fragment key={i}>
            <Solid pts={p.body as Pt[]} color={C.violetL} depth={40} bevel={8} opacity={o} />
            <Ball at={[p.head[0], p.head[1], 0]} r={p.r * P.unit} color={C.violetL} opacity={o} /></React.Fragment>; })}
        </>}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {big && lineOn > 0.02 && <Path P={P} pts={D.line} color={C.amber} width={7 + 3 * payoff} reveal={lineOn} opacity={0.9 * lineOp} />}
        {growing && bellK > 0.02 && <Path P={P} pts={D.bell} color={C.amber} width={11} reveal={bellK} />}
        {small && SMALL.counts.map((_, k) => landedIn[k] > 0 && <text key={k} x={P.x((k - 2) * SMALL.sx)} y={P.y(2 * SMALL.rb * landedIn[k] + 0.22)}
          textAnchor="middle" fontSize={avg > 0 && (k === 0 || k === 2 || k === 4) ? 72 : 60} fontWeight={800} fill={k === 2 ? C.violetL : k === 0 || (k === 4 && avg > 0) ? C.amber : C.text}
          stroke="#22366f" strokeWidth={16} paintOrder="stroke" strokeLinejoin="round"
          opacity={k === 1 || k === 3 ? 1 - 0.75 * avg : 1} style={{ fontFamily: 'Geist, sans-serif' }}>{landedIn[k]}</text>)}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        {big && !solo && <Readout side="left" name="balls" opacity={bigIn * (1 - lead)}>{landed.toLocaleString('en-US')}</Readout>}
        {big && !solo && <Readout side="right" name="rows" opacity={bigIn * (1 - lead)}>{D.labels.rows}</Readout>}
        {solo && soloK > 0 && <Readout side="left" name="this peg" color={C.amber} opacity={1}>
          {(() => { const i = Math.min(D.rows - 1, Math.floor(Math.min(1, soloK) * (D.solo.path.length - 1) / 10 - D.t0)); return i < 0 ? '' : D.solo.bits[i] === '1' ? D.labels.R : D.labels.L; })()}</Readout>}
        {solo && <Readout side="right" name="each way" opacity={enter(s, t.one + 0.5, 0.3)}>{D.labels.half}</Readout>}
        {small && <Readout side="right" name="rows" opacity={smallIn}>{SMALL.n}</Readout>}
        {small && <Readout side="left" name="routes" opacity={enter(s, t.left, 0.3)}>{landedIn.reduce((a, b) => a + b, 0)}</Readout>}
        {growing && <Readout side="left" name="rows" opacity={1}>{G.n}</Readout>}
        {tall && <Readout side="left" name="DNA variants" color={C.amber} opacity={enter(s, t.spots, 0.4)}>{D.labels.variants}</Readout>}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 72,
          color: C.text, textShadow: '0 2px 24px rgba(3,6,16,0.95)', opacity: lead }}>
          {D.labels.who}<div style={{ fontStyle: 'normal', fontSize: 60, color: C.amber }}>{D.labels.year}</div></div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
