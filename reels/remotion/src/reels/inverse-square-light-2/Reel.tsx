// inverse-square-light-2: "Twice as far, a quarter of the light". The beam through one square, two and three steps out.
// A 3D topic: an orbit camera (views solved in compute.py so the picture fills the stage), no MOMENT.
// Cold open: line 1 plays over the payoff picture (the whole beam out to three steps, the squares lit), then it builds.
// Every vertex, number and label comes from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, blendCam, camAt, coldOpen, enter, exit, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 150);              // only the unit matters: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type Cell = { grid: V3[][]; c: V3; ij: number[] };
const CELLS = D.cells as unknown as Record<string, Cell[]>;
const BEAM = D.beam as unknown as Record<string, V3[][][]>;
const L = D.labels;

const t = {
  one: B.line('one'), two: B.line('two'), four: B.line('four'), quarter: B.line('quarter'), three: B.line('three'),
  why: B.line('why'), wider: B.word('why', 'wider'), taller: B.word('why', 'taller'), wide: B.line('wide'),
  tall: B.word('wide', 'tall'), area: B.line('area'), four2: B.word('area', 'four'), sphere: B.line('sphere'),
  payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.0);

type View = { az: number; el: number; fov: number; framing: number; target: number[] };
const V = D.cams as unknown as Record<string, View>;
const cam = (n: string): Cam => { const v = V[n]; return orbitCam({ az: v.az, el: v.el, fov: v.fov, framing: v.framing, target: v.target as V3 }); };
const KEYS: [number, string, number][] = [
  [0, 'near', 0.01], [t.three - 0.2, 'all', 1.4], [t.why, 'face', 1.4], [t.sphere - 0.1, 'sphere', 1.6], [t.payoff, 'all', 1.4],
];
const camFn = (s: number): Cam => {
  let c = cam(KEYS[0][1]);
  for (const [at, n, dur] of KEYS) if (s >= at) c = blendCam(c, cam(n), move(s, at, dur));
  return { ...c, az: c.az + 0.01 * s }; };

const mix = (a: string, b: string, k: number) => {
  const h = (x: string, i: number) => parseInt(x.slice(1 + 2 * i, 3 + 2 * i), 16);
  return '#' + [0, 1, 2].map(i => Math.round(h(a, i) + (h(b, i) - h(a, i)) * Math.min(1, Math.max(0, k))).toString(16).padStart(2, '0')).join(''); };
const DIM = '#3a3f55';
const SHADE: Record<string, number> = { '1': 1, '2': 0.62, '3': 0.45 };   // brighter where each square gets more of the light

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 600, [side]: 70, textAlign: side, opacity }}>{/* under the two-line title block */}
    <div style={{ fontFamily: SERIF, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontFamily: FONT, fontSize: 58, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Pin: React.FC<{ at: [number, number]; color: string; size?: number; opacity: number; children: React.ReactNode }> = ({ at, color, size = 44, opacity, children }) =>
  <div style={{ position: 'absolute', left: at[0] - 150, width: 300, top: at[1] - size * 0.6, textAlign: 'center', fontFamily: FONT, fontSize: size,
    fontWeight: 800, color, opacity, textShadow: '0 2px 14px rgba(3,6,16,0.95)' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const c = camAt(P, camFn, s);
  const reach = s < t.two ? 1 : s < t.three ? 2 : 3;                  // how far the beam reaches
  const grow = s < t.two ? enter(s, t.one, 0.6) : s < t.three ? enter(s, t.two + 0.1, 0.7) : enter(s, t.three + 0.1, 0.7);
  const stepOn = (d: number) => d === 1 ? enter(s, t.one, 0.5) : d === 2 ? enter(s, t.two + 0.5, 0.4) : enter(s, t.three + 0.6, 0.4);
  const sphereOn = enter(s, t.sphere + 0.3, 0.5) * exit(s, t.payoff + 0.2, 0.4);
  const payoff = enter(s, t.payoff, 0.6);
  // the width and height bars on the step-one and step-two squares
  const wideOn = enter(s, t.wider, 0.3) * exit(s, t.sphere, 0.3), tallOn = enter(s, t.taller, 0.3) * exit(s, t.sphere, 0.3);
  const sq = (d: number) => { const g = CELLS[String(d)], f = g[0].grid[0][0], l = g[g.length - 1].grid[1][1];
    return { y0: f[1], y1: l[1], z0: f[2], z1: l[2], x: f[0] }; };
  const bars = [1, 2].map(d => { const q = sq(d); return {
    w: [[q.x, q.y0 - 0.06, q.z0], [q.x, q.y0 - 0.06, q.z1]] as V3[], h: [[q.x, q.y0, q.z1 + 0.06], [q.x, q.y1, q.z1 + 0.06]] as V3[],
    wl: [q.x, q.y0 - 0.32, (q.z0 + q.z1) / 2] as V3, hl: [q.x, (q.y0 + q.y1) / 2, q.z1 + 0.34] as V3 }; });
  const fourPulse = enter(s, t.four2, 0.3) * exit(s, t.sphere, 0.3);
  const quarterOn = enter(s, t.quarter, 0.3) * exit(s, t.three + 0.4, 0.3) + enter(s, t.payoff + 0.3, 0.4);
  const oneOn = enter(s, t.one + 0.6, 0.3) * exit(s, t.two + 0.5, 0.3);

  return (
    <AbsoluteFill>
      <Halo x={540} y={1000} r={520} color={C.amber} opacity={0.6 * payoff} />
      <Stage3D P={P} cam={camFn}>
        <Ball at={D.bulb as V3} r={30} color={C.amber} glow />
        {/* the beam: the far reach grows out of the nearer one */}
        {BEAM[String(reach)].map((f, k) => <Surface key={'b' + k} grid={f} color={C.amber} opacity={0.22 * grow} />)}
        {reach > 1 && BEAM[String(reach - 1)].map((f, k) => <Surface key={'p' + k} grid={f} color={C.amber} opacity={0.22 * (1 - grow)} />)}
        {(D.edges as V3[][]).map((e, k) => <Tube key={'e' + k} path={[e[0], [e[0][0] + (e[1][0] - e[0][0]) * reach / 3 * Math.min(1, 0.4 + 0.6 * grow),
          e[0][1] + (e[1][1] - e[0][1]) * reach / 3 * Math.min(1, 0.4 + 0.6 * grow), e[0][2] + (e[1][2] - e[0][2]) * reach / 3 * Math.min(1, 0.4 + 0.6 * grow)]]}
          r={4} color={C.amber} opacity={0.8} />)}
        {/* the squares at one, two and three steps */}
        {['1', '2', '3'].map(d => stepOn(Number(d)) > 0 && CELLS[d].map((cl, k) => {
          const lit = reach >= Number(d) ? 1 : 0;
          const glow = d === '2' ? 1 + 0.25 * fourPulse : 1;
          return <Surface key={d + k} grid={cl.grid} color={mix(DIM, C.amber, lit * SHADE[d] * glow)} opacity={stepOn(Number(d)) * (1 - 0.5 * sphereOn)} />; }))}
        {bars.map((b, k) => <React.Fragment key={'w' + k}>
          <Tube path={b.w} r={9} color={C.blueL} opacity={wideOn} />
          <Tube path={b.h} r={9} color={C.violetL} opacity={tallOn} />
        </React.Fragment>)}
        {/* the whole sphere at two steps, and the patch the beam lights on it */}
        {sphereOn > 0 && <>
          <Surface grid={D.sphere as V3[][]} color={C.blueL} opacity={0.28 * sphereOn} />
          <Surface grid={D.patch as V3[][]} color={C.amber} opacity={sphereOn} />
        </>}
      </Stage3D>
      {/* labels on the squares */}
      <Pin at={project(c, CELLS['1'][0].c)} color={C.text} size={52} opacity={oneOn}>{L.one}</Pin>
      {CELLS['2'].map((cl, k) => <Pin key={k} at={project(c, cl.c)} color={C.text} size={46} opacity={quarterOn}>{L.quarter}</Pin>)}
      {bars.map((b, k) => <React.Fragment key={k}>
        <Pin at={project(c, b.wl)} color={C.blueL} size={40} opacity={enter(s, t.wide + 0.3 + k * 0.6, 0.3) * exit(s, t.sphere, 0.3)}>{L.wide[k]}</Pin>
        <Pin at={project(c, b.hl)} color={C.violetL} size={40} opacity={enter(s, t.tall + k * 0.4, 0.3) * exit(s, t.sphere, 0.3)}>{L.wide[k]}</Pin>
      </React.Fragment>)}
      <Readout side="left" name="squares" opacity={enter(s, t.one + 0.5, 0.3) * exit(s, t.why, 0.3) + enter(s, t.payoff + 0.3, 0.3)}>
        <span style={{ color: C.text }}>{L.squares[s >= t.payoff ? 1 : reach - 1]}</span>
      </Readout>
      <Readout side="right" name="light each" opacity={enter(s, t.one + 0.5, 0.3) * exit(s, t.why, 0.3) + enter(s, t.payoff + 0.3, 0.3)}>
        <span style={{ color: C.amber }}>{s < t.four ? L.per[0] : L.per[s >= t.payoff ? 1 : reach - 1]}</span>
      </Readout>
      <Readout side="right" name="area" opacity={enter(s, t.area, 0.3) * exit(s, t.payoff, 0.3)}>
        <span style={{ color: C.amber }}>{L.area}</span>
      </Readout>
    </AbsoluteFill>); };

const SFX: Sfx[] = [
  { at: t.one, kind: 'pop', volume: 0.2 }, { at: t.two + 0.5, kind: 'whoosh', volume: 0.16 },
  { at: t.three + 0.6, kind: 'whoosh', volume: 0.16 }, { at: t.four2, kind: 'tick', volume: 0.2 }, { at: t.payoff, kind: 'chime', volume: 0.25 },
];

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
