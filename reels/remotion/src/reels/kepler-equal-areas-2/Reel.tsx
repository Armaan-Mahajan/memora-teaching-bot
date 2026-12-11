// kepler-equal-areas-2: "Fast or slow, every wedge is equal". A planet on an eccentric orbit (simulated in compute.py)
// sweeps twelve wedges, one per twelfth of its year: short and fat near the Sun, long and thin far out, all the same area.
// Then why: the pull points at the Sun, so distance × sideways speed never changes.
// Cold open: the finished orbit with all twelve wedges (the payoff picture), then the reel rewinds and sweeps them.
// Every point, wedge and label comes from data.json; every beat from the voice. The orbit plays back at one constant
// rate (a "twelfths of a year" readout shows simulated time).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, Halo, SERIF, Solid, Stage3D, TeachShell, Tube, beats, coldOpen, enter, plane, sampleAt, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(804, 925, 440);           // the Sun at (804, 925); aphelion (−1.6) at x 100, perihelion (0.4) at x 980
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;
const L = D.labels;
const W = D.W, T = D.T;
const wedges = D.wedges as Pt[][];
const outline = D.outline as Pt[];

const t = {
  hook: B.line('hook'), wedge: B.line('wedge'), near: B.line('near'), fat: B.word('near', 'fat'), far: B.line('far'),
  farEnd: B.lineEnd('far'), thin: B.word('far', 'thin'), same: B.line('same'), equal: B.word('same', 'equal'),
  why: B.line('why'), pull: B.line('pull'), across: B.line('across'), close: B.line('close'), faster: B.word('close', 'faster'),
  product: B.line('product'), four: B.word('product', 'two'), payoff: B.line('payoff'), every: B.word('payoff', 'every'),
};
export const REVEAL_AT = t.payoff;
// the cold open: all twelve wedges, the Sun glowing (the payoff picture), under line 1; then the rewind
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.9);
// the one 3D moment: late in the payoff line, after the cold-open picture time, when nothing is read off the picture
export const MOMENT = { at: t.payoff + 1.4, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 1.4)) };

// playback: the orbit starts (at the start of the perihelion wedge) once the rewind is over, at one constant rate chosen
// so the aphelion wedge is finished as the "far" line ends. Seven twelfths of a year in that time.
const START = COLD_OPEN.at + COLD_OPEN.dur + 0.1;
const RATE = (t.farEnd - START) / (7 * T / W);         // reel seconds per simulated time unit, constant
if (!(RATE > 0)) throw new Error(`kepler: the "far" line ends before the orbit can start (${(t.farEnd - START).toFixed(2)} s)`);
const simAt = (s: number) => Math.max(0, (s - START) / RATE);
const planet = (s: number): number[] => sampleAt(D.samples, D.hz, simAt(s) % T);

/** the part of wedge k swept by simulated time u (from the start), as a polygon: the Sun, then the arc so far */
const swept = (k: number, u: number): Pt[] => {
  const f = Math.min(1, Math.max(0, u / (T / W) - k)); if (f <= 0) return [];
  const w = wedges[k]; const n = w.length - 1;            // w[0] is the Sun, w[1..n] the arc
  const m = Math.floor(f * (n - 1)) + 1;
  const pts = w.slice(0, m + 1);
  if (f < 1) { const p = planet(START + u * RATE); pts.push([p[0], p[1]]); }
  return pts; };

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number; color?: string }> = ({ side, name, children, opacity, color = C.text }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: -1.2, color, lineHeight: 1.1, textShadow: '0 2px 16px rgba(3,6,16,0.95), 0 0 4px rgba(3,6,16,0.9)' }}>{children}</div>
  </div>;

/** a label pinned to a plane point (px offsets), for the 2D layer over the flat 3D stage */
const Tag: React.FC<{ at: number[]; dx?: number; dy?: number; color?: string; size?: number; opacity: number; children: React.ReactNode }> =
  ({ at, dx = 0, dy = 0, color = C.text, size = 46, opacity, children }) =>
  <div style={{ position: 'absolute', left: P.x(at[0]) + dx, top: P.y(at[1]) + dy, transform: 'translate(-50%, -50%)', opacity,
    fontSize: size, fontWeight: 800, color, letterSpacing: -1, textShadow: '0 2px 14px rgba(3,6,16,0.95)', whiteSpace: 'nowrap' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const u = simAt(s);                                   // simulated time since the start
  const p = planet(s);
  const show = enter(s, t.hook, 0.01);
  // the explanation dims the wedges; the payoff brings them back
  const explain = enter(s, t.why, 0.5) * (1 - enter(s, t.payoff, 0.6));
  const payoff = enter(s, t.payoff, 0.6);
  const hiNear = enter(s, t.near, 0.3), hiFar = enter(s, t.far, 0.3);
  const same = enter(s, t.equal, 0.35) * (1 - enter(s, t.why, 0.4));
  const wedgeOp = (k: number) => {
    const base = 0.78 - 0.55 * explain;
    if (k === 0) return Math.min(1, base + 0.22 * hiNear * (1 - explain));
    if (k === W / 2) return Math.min(1, base + 0.22 * hiFar * (1 - explain));
    return base * (1 - 0.35 * (Math.max(hiNear, hiFar) * (1 - enter(s, t.why, 0.4))));
  };
  const wedgeCol = (k: number) => (k === 0 || k === W / 2) && (same > 0.5 || payoff > 0.5) ? C.amber : k % 2 ? C.violetL : C.blueL;
  // the pull: an arrow on the planet toward the Sun ("why"), then at eight evenly timed points ("pull")
  const r = Math.hypot(p[0], p[1]);
  const pullOne = enter(s, t.why + 0.3, 0.3) * (1 - enter(s, t.close, 0.4));
  const pullAll = enter(s, t.pull, 0.4) * (1 - enter(s, t.across, 0.4));
  const across = enter(s, t.across, 0.4) * (1 - enter(s, t.close, 0.4));
  // close in vs far out: distance bars, then speed arrows, then the products
  const dist = enter(s, t.close, 0.4) * (1 - enter(s, t.payoff, 0.5));
  const speed = enter(s, t.faster, 0.4) * (1 - enter(s, t.payoff, 0.5));
  const prod = enter(s, t.product, 0.4) * (1 - enter(s, t.payoff, 0.5));
  const planetOp = 1 - 0.75 * dist;
  const sunR = 40 + 8 * payoff;
  const peri = D.peri as Pt, aph = D.aph as Pt;

  return (
    <AbsoluteFill>
      <Halo x={P.cx} y={P.cy} r={200 + 260 * payoff} color={C.amber} opacity={(0.7 + 0.3 * payoff) * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {/* the orbit: its whole area, faint, under the wedges, and its rim */}
        <Solid pts={outline} color={C.blue} depth={14} opacity={0.42 * show} />
        <Tube path={[...outline, outline[0]].map(([x, y]) => [x, y, 0.02] as [number, number, number])} r={5} color={C.textSoft} opacity={0.9 * show} />
        {/* the twelve wedges, each swept as the planet goes; a twelfth of the year each */}
        {wedges.map((_, k) => { const pts = swept(k, u); return pts.length >= 3 &&
          <Solid key={k} pts={pts} color={wedgeCol(k)} depth={34} opacity={wedgeOp(k)} />; })}
        {/* distance bars: Sun to perihelion, Sun to aphelion */}
        <Solid pts={[[0, -0.025], [peri[0], -0.025], [peri[0], 0.025], [0, 0.025]]} color={C.blueL} depth={50} opacity={dist} />
        <Solid pts={[[0, -0.025], [aph[0], -0.025], [aph[0], 0.025], [0, 0.025]]} color={C.violetL} depth={50} opacity={dist} />
        {/* speed arrows at those two points (length ∝ speed) */}
        <Arrow3D from={peri} to={D.periV as Pt} color={C.amber} width={36} depth={40} z={0.06} opacity={speed} />
        <Arrow3D from={aph} to={D.aphV as Pt} color={C.amber} width={36} depth={40} z={0.06} opacity={speed} />
        {/* the pull on the planet, toward the Sun */}
        <Arrow3D from={[p[0], p[1]]} to={[p[0] - 0.24 * p[0] / r, p[1] - 0.24 * p[1] / r]} color={C.text} width={30} depth={36} z={0.07} opacity={pullOne * (1 - pullAll)} />
        {D.pulls.map((q, i) => <Arrow3D key={i} from={q.at as Pt} to={q.to as Pt} color={C.text} width={28} depth={34} z={0.07} opacity={pullAll} />)}
        {/* across: the Sun–planet line */}
        <Tube path={[[0, 0, 0.07], [p[0], p[1], 0.07]]} r={6} color={C.text} opacity={across} />
        {/* the Sun and the planet */}
        <Ball at={[0, 0, 0.08]} r={sunR} color={C.amber} glow />
        <Ball at={[p[0], p[1], 0.09]} r={24} color={C.blueL} opacity={planetOp * show} />
        {D.pulls.map((q, i) => <Ball key={'b' + i} at={[q.at[0], q.at[1], 0.09]} r={18} color={C.blueL} opacity={pullAll} />)}
      </Stage3D>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        <Readout side="left" name="each wedge" opacity={enter(s, t.wedge, 0.35) * (1 - enter(s, t.same, 0.35))}>{L.twelfth}</Readout>
        <Readout side="left" name="sideways push" opacity={across} color={C.amber}>{L.across}</Readout>
        <Readout side="left" name="near end" opacity={prod} color={C.blueL}>{L.prodStr[0]}</Readout>
        <Readout side="right" name="far end" opacity={prod} color={C.violetL}>{L.prodStr[1]}</Readout>
        {/* the two areas, on their wedges */}
        <Tag at={D.areaAt[0]} opacity={same + payoff * (1 - same)} color={C.text}>{L.area}</Tag>
        <Tag at={D.areaAt[1]} opacity={same + payoff * (1 - same)} color={C.text}>{L.areaFar}</Tag>
        {/* distances and speeds */}
        <Tag at={D.distAt[0]} dy={-46} opacity={dist} color={C.blueL}>{L.dist[0]}</Tag>
        <Tag at={D.distAt[1]} dy={-46} opacity={dist} color={C.violetL}>{L.dist[1]}</Tag>
        <Tag at={D.periV} dx={-62} dy={10} opacity={speed} color={C.amber}>{L.speed[0]}</Tag>
        <Tag at={D.aphV} dx={54} dy={6} opacity={speed} color={C.amber}>{L.speed[1]}</Tag>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: START, kind: 'whoosh', volume: 0.16 }, { at: t.equal, kind: 'chime', volume: 0.3 }, { at: t.four, kind: 'pop', volume: 0.25 }]}>
    <Scene />
  </TeachShell>;
