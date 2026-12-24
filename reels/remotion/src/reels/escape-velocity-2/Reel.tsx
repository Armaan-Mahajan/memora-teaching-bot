// escape-velocity-2: "Always pulled back, never comes back". Three straight-up launches in Earth's gravity well: out is the
// distance from Earth's centre, down is the energy still needed to get out, so the slope is the pull. 8 and 10 km/s fall
// back; 11.2 has paid for the whole climb. A 3D topic: orbit camera, no MOMENT. The flights are simulated in compute.py and
// played back at one constant rate each (the clock shows flight time); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, Halo, SERIF, Stage3D, Surface, TeachShell, Tex, Tube, beats, camAt, coldOpen, enter, lerp, move, orbitCam, plane, project, sampleAt } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 925, 100);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  eight: B.line('eight'), climbs: B.word('eight', 'climbs'), radius: B.word('eight', 'radius'), ten: B.line('ten'), up: B.word('ten', 'up'),
  fade: B.line('fade'), cost: B.line('cost'), takes: B.word('cost', 'takes'), set: B.line('set'),
  eleven: B.word('set', 'eleven'), payoff: B.line('payoff'), never: B.word('payoff', 'never'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.never);

type Flight = { rows: number[][]; T: number; tTop: number; v0: number; label: string };
const F = D.flights as unknown as Record<'eight' | 'ten' | 'escape', Flight>;
const R_END = 9.6;                          // how far the last launch gets by the end card (it stays in the picture)
// one constant playback rate per flight (flight seconds per reel second), set by the voice: the top lands on its word
const TEN_AT = t.ten + 0.15;
const rate8 = F.eight.tTop / Math.min(t.radius + 0.2 - t.climbs, (TEN_AT - 0.1 - t.climbs) / 2);
const rate10 = F.ten.tTop / Math.min(t.up + 0.2 - TEN_AT, (t.fade + 0.2 - TEN_AT) / 2);
const endRow = F.escape.rows.findIndex(r => r[0] >= R_END);
const rate11 = (F.escape.T * endRow) / (F.escape.rows.length - 1) / (END_AT - t.eleven);
const RUNS = [
  { f: F.eight, at: t.climbs, rate: rate8, from: t.eight, to: t.ten },
  { f: F.ten, at: TEN_AT, rate: rate10, from: t.ten, to: t.fade + 0.2 },
  { f: F.escape, at: t.eleven, rate: rate11, from: t.set, to: Infinity },
];

const well = (r: number) => -D.depth / r;
const RINGS = D.rings as unknown as V3[][]; const RADII = D.radii;
/** the well out to radius r: the computed rings, the last one part way to the next */
const wellTo = (r: number): V3[][] => {
  let i = RADII.findIndex(q => q > r); if (i < 1) i = RADII.length - 1;
  const k = (r - RADII[i - 1]) / (RADII[i] - RADII[i - 1]);
  return [...RINGS.slice(0, i), RINGS[i].map((p, c) => p.map((v, j) => lerp(RINGS[i - 1][c][j], v, k)) as V3)]; };
const mix = (a: number[], b: number[], k: number) => '#' + a.map((v, i) => Math.round(lerp(v, b[i], k)).toString(16).padStart(2, '0')).join('');
const NEAR = [139, 92, 246], FAR = [30, 44, 104];

// zoom: 0 = the first launch, 1 = the second and the pull, 2 = the escape
const z1 = (s: number) => move(s, t.ten - 0.2, 0.9), z2 = (s: number) => move(s, t.set - 0.1, 1.3);
const by = (s: number, a: number, b: number, c: number) => lerp(lerp(a, b, z1(s)), c, z2(s));
const framing = (s: number) => by(s, 6.6, 9.6, 14.8);
const camFn = (s: number): Cam => {
  const fr = framing(s);
  return orbitCam({ az: -0.42 + 0.008 * s, el: by(s, 0.64, 0.52, 0.37), fov: 24, framing: fr,
    target: [by(s, 0.55, 1.5, 3.7), by(s, -0.95, -0.75, -0.5) + (90 / 990) * fr, 0] }); };

const Tag: React.FC<{ name: string; value: string; color: string; opacity: number; right?: boolean; sub?: string }> = ({ name, value, color, opacity, right, sub }) =>
  <div style={{ position: 'absolute', top: 562, [right ? 'right' : 'left']: 60, textAlign: right ? 'right' : 'left', opacity, textShadow: '0 2px 18px rgba(3,6,16,0.95)' }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 3, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 54, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.1, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    {sub && <div style={{ fontSize: 34, fontWeight: 600, color: C.textSoft, fontVariantNumeric: 'tabular-nums' }}>{sub}</div>}
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const cam = camAt(P, camFn, s);
  const zoom = framing(s) / (990 / P.unit);                    // keeps balls and lines the same size on screen
  const lift = (r: number, px = 16): V3 => [r, well(r) + (px * zoom) / P.unit, 0];
  const pin = (p: V3, dx: number, dy: number, w = 420): React.CSSProperties => { const [x, y] = project(cam, p);
    return { position: 'absolute', left: x + dx - w / 2, width: w, top: y + dy, textAlign: 'center', fontWeight: 800, textShadow: '0 2px 16px rgba(3,6,16,0.95)' }; };
  const rShow = by(s, 3.0, 5.6, 10.3);
  const grid = wellTo(rShow);
  const colors = grid.map((_, i) => { const k = Math.min(1, Math.log(Math.min(RADII[i], rShow)) / Math.log(rShow)); return grid[i].map(() => mix(NEAR, FAR, k)); });
  const run = RUNS.find(r => s >= r.from && s < r.to);
  const time = run ? Math.max(0, Math.min(run.f.T, (s - run.at) * run.rate)) : 0;
  const now = run ? sampleAt(run.f.rows, (run.f.rows.length - 1) / run.f.T, time, run.f.T) : [1, 0];
  const landed = !!run && run.f !== F.escape && time >= run.f.T;
  const far = run ? (run.f !== F.escape && time > run.f.tTop ? D.markR[run.f === F.eight ? 'eight' : 'ten'] : now[0]) : 1;
  const trail: V3[] = []; if (far > 1.02) for (let i = 0; i <= 40; i++) trail.push(lift(lerp(1, far, i / 40), 8));
  const mins = Math.floor(time / 60);
  const clock = `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')} min`;
  const m8 = enter(s, t.radius, 0.3) * (1 - enter(s, t.ten, 0.3)), m10 = enter(s, t.up - 0.1, 0.3) * (1 - enter(s, t.fade, 0.3));
  const ghosts = 1 - enter(s, t.cost, 0.4);
  const costOn = enter(s, t.cost + 0.1, 0.4) * (1 - enter(s, t.payoff, 0.4));
  const costK = move(s, t.cost + 0.1, Math.max(0.6, t.takes - t.cost));
  const pay = enter(s, t.payoff, 0.6);
  const spokes = Array.from({ length: 24 }, (_, j) => j * 3);
  const [bx, by_] = project(cam, lift(now[0]));

  return <AbsoluteFill>
    <Halo x={bx} y={by_} r={260} opacity={0.95 * pay} />
    <Stage3D P={P} cam={camFn}>
      <Surface grid={grid} colors={colors} />
      {spokes.map(c => <Tube key={c} path={grid.map(row => [row[c][0], row[c][1] + 0.012 * zoom, row[c][2]] as V3)} r={1.8 * zoom} color={C.violetL} opacity={0.4} />)}
      {grid.map((row, i) => i % 5 === 0 && i > 0 ? <Tube key={i} path={row.map(p => [p[0], p[1] + 0.012 * zoom, p[2]] as V3)} r={1.8 * zoom} color={C.violetL} opacity={0.4} /> : null)}
      <Ball at={[0, well(1), 0]} r={P.unit * 0.99} color={C.blueL} />
      {m8 > 0.01 && <Tube path={D.marks.eight as unknown as V3[]} r={6 * zoom} color={C.text} opacity={m8} />}
      {m10 > 0.01 && <Tube path={D.marks.ten as unknown as V3[]} r={6 * zoom} color={C.text} opacity={m10} />}
      {trail.length > 1 && <Tube path={trail} r={8 * zoom} color={C.amber} />}
      {run && !landed && <Ball at={lift(now[0])} r={24 * zoom} color={C.amber} />}
      {D.arrows.map((a, i) => { const o = ghosts * enter(s, t.fade + 0.1 + 1.0 * i, 0.35);
        return o > 0.01 ? <React.Fragment key={i}>
          <Arrow3D from={[a.from[0], a.from[1] + 0.42]} to={[a.to[0], a.to[1] + 0.42]} width={24} depth={24} color={C.text} opacity={o} />
          <Ball at={lift(a.from[0])} r={24 * zoom} color={C.amber} opacity={o} />
        </React.Fragment> : null; })}
      {costOn > 0.01 && costK > 0.12 && <Arrow3D from={[0, well(1)]} to={[0, lerp(well(1), 0, costK)]} width={46} depth={30} z={1.05} color={C.amber} opacity={costOn} />}
    </Stage3D>
    <Tag name="launch" value={run?.f.label ?? ''} color={C.amber} opacity={run ? (s < t.set ? 1 : enter(s, t.eleven, 0.3)) : 0} />
    <Tag name="speed now" value={`${Math.abs(now[1]).toFixed(1)} km/s`} color={C.text} right sub={clock}
      opacity={run && s >= run.at ? 1 : 0} />
    <div style={{ ...pin(lift(D.markR.eight), 0, 48), fontSize: 40, opacity: m8 }}>{D.labels.eight}</div>
    <div style={{ ...pin(lift(D.markR.ten), 0, 48), fontSize: 40, opacity: m10 }}>{D.labels.ten}</div>
    {D.arrows.map((a, i) => <div key={i} style={{ ...pin(lift(a.from[0]), 75, 30, 260), fontSize: 42, opacity: ghosts * enter(s, t.fade + 0.2 + 1.0 * i, 0.35) }}>{a.label} {D.labels.unit}</div>)}
    <Tag name="the whole climb" value={D.labels.energy} color={C.amber} opacity={enter(s, t.takes - 0.2, 0.3) * (1 - enter(s, t.eleven - 0.35, 0.3))} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1284, textAlign: 'center', fontSize: 32, fontWeight: 600, color: C.textSoft,
      textShadow: '0 2px 14px rgba(3,6,16,0.95)', opacity: enter(s, t.eight + 0.3, 0.4) }}>{D.labels.axes}</div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1090, textAlign: 'center', opacity: enter(s, t.eleven, 0.35) * (1 - enter(s, t.payoff, 0.3)),
      textShadow: '0 2px 18px rgba(3,6,16,0.95)' }}><Tex tex={D.labels.formula} color={C.text} size={54} /></div>
  </AbsoluteFill>; };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.climbs, kind: 'whoosh', volume: 0.16 }, { at: TEN_AT, kind: 'whoosh', volume: 0.16 },
      { at: t.eleven, kind: 'whoosh', volume: 0.2 }, { at: t.never, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
