// platonic-five-2: "There is no sixth perfect solid", and one corner proves it. A 3D topic: orbit camera, no MOMENT.
// Cold open: line 1 plays over the five solids, each with one corner lit (the payoff picture); then the reel works back
// to why: one corner of a cube unfolds and leaves a gap, and only five ways of closing a corner exist.
// Every vertex, angle and label comes from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, Halo, Stage3D, Surface, TeachShell, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 150);             // only the unit matters here: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type Fan = { p: number; q: number; stages: V3[][][]; gap: V3[] | null; label: string };
type Sol = { V: V3[]; F: number[][]; corner: number[]; c: V3; R: number };
const FANS = D.fans as unknown as Record<string, Fan>;
const SOL = D.solids as unknown as Record<string, Sol>;
const L = D.labels;

const t = {
  corner: B.line('corner'), look: B.word('corner', 'look'), three: B.line('three'), unfold: B.line('unfold'), gap: B.word('unfold', 'gap'),
  fold: B.line('fold'), less: B.word('fold', 'under'), tri: B.line('tri'), six: B.line('six'), square: B.line('square'),
  cube: B.word('square', 'cube'), pent: B.line('pent'), still: B.word('pent', 'fit'), pFour: B.word('pent', 'four'), sqFour: B.word('square', 'four'), hex: B.line('hex'), bigger: B.line('bigger'),
  payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
// the cold open: the payoff picture (all five, corners lit) under line 1, then the rewind
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.2);

// ---- geometry helpers (all vertices come from data.json; here they are only moved and scaled)
const at = (o: V3, k: number, p: V3): V3 => [o[0] + k * p[0], o[1] + k * p[1], o[2] + k * p[2]];
const fanAt = (f: Fan, fold: number): V3[][] => {
  const m = Math.max(0, Math.min(1, fold)) * (f.stages.length - 1), i = Math.min(f.stages.length - 2, Math.floor(m)), k = m - i;
  if (f.stages.length === 1) return f.stages[0];
  const a = f.stages[i], b = f.stages[i + 1];
  return a.map((face, j) => face.map((v, n) => [lerp(v[0], b[j][n][0], k), lerp(v[1], b[j][n][1], k), lerp(v[2], b[j][n][2], k)] as V3)); };
const fanGrid = (poly: V3[]): V3[][] => {
  const c: V3 = [0, 1, 2].map(d => poly.reduce((s, v) => s + v[d], 0) / poly.length) as V3;
  return [[...poly, poly[0]].map(() => c), [...poly, poly[0]]]; };

/** a polygon face as a lit surface */
const Face: React.FC<{ poly: V3[]; color: string; opacity: number }> = ({ poly, color, opacity }) =>
  opacity > 0.01 ? <Surface grid={fanGrid(poly)} color={color} opacity={opacity >= 0.99 ? 1 : opacity} /> : null;

/** a fan of faces (a corner) placed at o, scaled k; flat fans get a hair of depth between faces so they never flicker */
const FanView: React.FC<{ f: Fan; fold: number; o: V3; k?: number; color: string; opacity: number }> = ({ f, fold, o, k = 1, color, opacity }) =>
  <>{fanAt(f, fold).map((face, j) => <Face key={j} poly={face.map(v => at([o[0], o[1], o[2] + 0.004 * j], k, v))} color={color} opacity={opacity} />)}</>;

/** a whole solid: corner faces in amber, the rest in blue; placed so its centre sits at o */
const SolidView: React.FC<{ s: Sol; o: V3; k: number; opacity: number; rest?: number; lit?: number }> = ({ s, o, k, opacity, rest = 1, lit = 1 }) => {
  const base: V3 = [o[0] - k * s.c[0], o[1] - k * s.c[1], o[2] - k * s.c[2]];
  return <>{s.F.map((f, j) => { const isC = s.corner.includes(j);
    return <Face key={j} poly={f.map(i => at(base, k, s.V[i]))} color={isC && lit > 0.5 ? C.amber : C.blueL} opacity={opacity * (isC ? 1 : rest)} />; })}</>; };

// the gallery: five solids, each scaled to the same size (circumradius G), corners lit
const G = 0.95;
const GAL: [string, V3][] = [['tetra', [-1.25, 1.05, 0]], ['cube', [1.25, 1.05, 0]], ['octa', [-2.35, -1.25, 0]], ['dodeca', [0, -1.25, 0]], ['icosa', [2.35, -1.25, 0]]];

// phases: which framing the camera holds, by line
const FRAMING: [number, number][] = [[0, 6.2], [t.corner, 4.6], [t.three, 4.4], [t.unfold, 6.4], [t.tri, 8.2], [t.six, 4.2], [t.square, 4.4], [t.pent, 4.8],
  [t.hex, 5.4], [t.bigger, 5.8], [t.payoff, 6.2]];
const framingAt = (s: number) => { let f = FRAMING[0][1];
  for (let i = 1; i < FRAMING.length; i++) f = lerp(f, FRAMING[i][1], move(s, FRAMING[i][0] - 0.2, 0.9)); return f; };
const camFn = (s: number): Cam => {
  const gal = 1 - move(s, t.corner - 0.2, 0.9) + move(s, t.payoff - 0.2, 0.9);
  return orbitCam({ az: 0.3 + 0.22 * Math.sin(0.3 * s) * gal + 0.75 * (move(s, t.three + 0.2, 0.9) - move(s, t.unfold, 0.8)),
    el: 0.3, fov: 30, framing: framingAt(s), target: [0, 0.1 * framingAt(s), 0] }); };

const SFX: Sfx[] = [
  { at: t.gap, kind: 'pop', volume: 0.25 }, { at: t.fold + 0.2, kind: 'whoosh', volume: 0.16 }, { at: t.less, kind: 'tick', volume: 0.25 },
  { at: t.cube, kind: 'chime', volume: 0.22 }, { at: t.payoff, kind: 'chime', volume: 0.28 },
];

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const cam = camAt(P, camFn, s);
  const label = (p: V3, dy = 40) => { const [x, y] = project(cam, p); return { left: x - 260, width: 520, top: y + dy }; };
  // ---- the gallery (hook, frozen for the cold open, and payoff)
  const galOn = (1 - enter(s, t.corner, 0.5)) + enter(s, t.payoff, 0.6);
  // ---- the cube phase: corner, three, unfold, fold
  const cubeIn = enter(s, t.corner, 0.6) * (1 - enter(s, t.tri, 0.4));
  const cubeRest = 1 - enter(s, t.three, 0.5);                 // the other faces fade when the corner is singled out
  const cubeLit = s >= t.look ? 1 : 0;
  const CK = 1.4, cube = SOL.cube, co: V3 = [-CK * cube.c[0], -CK * cube.c[1], -CK * cube.c[2]];   // the corner's point when the cube is centred
  const unfold = move(s, t.unfold + 0.1, 1.1) - move(s, t.fold + 0.1, 1.4);
  const cornerOn = cubeIn * (s >= t.three ? 1 : 0);
  const cdown: V3 = [co[0], co[1] - 0.35 * unfold, co[2]];
  // ---- triangles: three corners side by side, folding up
  const triIn = enter(s, t.tri, 0.4) * (1 - enter(s, t.six, 0.4));
  const triFold = move(s, t.tri + 1.0, 1.6);
  const TRI: [string, number][] = [['3-3', -2.75], ['3-4', 0], ['3-5', 2.75]];
  // ---- six triangles flat; squares fold into a cube; pentagons into a dodecahedron; hexagons and bigger lie flat
  const sixIn = enter(s, t.six, 0.4) * (1 - enter(s, t.square, 0.4));
  const sqIn = enter(s, t.square, 0.4) * (1 - enter(s, t.pent, 0.4));
  const sqFold = move(s, t.square + 0.3, 1.2), sqCube = enter(s, t.cube, 0.6) * (1 - enter(s, t.sqFour, 0.35)), sq4 = enter(s, t.sqFour, 0.35) * (1 - enter(s, t.pent, 0.4));
  const pIn = enter(s, t.pent, 0.4) * (1 - enter(s, t.hex, 0.4));
  const pFold = move(s, t.pent + 0.4, 1.3), pSolid = enter(s, t.still, 0.6) * (1 - enter(s, t.pFour, 0.35)), p4 = enter(s, t.pFour, 0.35) * (1 - enter(s, t.hex, 0.4));
  const hexIn = enter(s, t.hex, 0.4) * (1 - enter(s, t.bigger, 0.4));
  const bigIn = enter(s, t.bigger, 0.4) * (1 - enter(s, t.payoff, 0.5));
  const dd = SOL.dodeca, DK = 1.0, po: V3 = [0, 0.2, 0];
  const sqo: V3 = [0, 0.3, 0];
  const payoff = enter(s, t.payoff, 0.6);

  return (
    <AbsoluteFill>
      <Halo x={540} y={860} r={560} color={C.amber} opacity={0.7 * payoff} />
      <Stage3D P={P} cam={camFn}>
        {galOn > 0.01 && GAL.map(([n, o]) => <SolidView key={n} s={SOL[n]} o={o} k={G / SOL[n].R} opacity={Math.min(1, galOn)} />)}
        {/* the cube, then its corner alone, unfolding and folding */}
        {cubeIn > 0.01 && s < t.three + 0.6 && <SolidView s={cube} o={[0, 0, 0]} k={CK} opacity={cubeIn} rest={cubeRest} lit={cubeLit} />}
        {cornerOn > 0.01 && s >= t.three + 0.6 && <FanView f={FANS['4-3']} fold={1 - unfold} o={cdown} k={CK} color={C.amber} opacity={cornerOn} />}
        {cornerOn > 0.01 && FANS['4-3'].gap && <Surface grid={[FANS['4-3'].gap.slice(1).map(() => at(cdown, CK, [0, 0, -0.01])),
          FANS['4-3'].gap.slice(1).map(v => at(cdown, CK, v))]} color={C.violetL} opacity={cornerOn * Math.max(0, 1 - 6 * (1 - unfold)) * enter(s, t.gap, 0.3)} />}
        {/* triangles */}
        {triIn > 0.01 && TRI.map(([k, x]) => <FanView key={k} f={FANS[k]} fold={triFold} o={[x, 0.1, 0]} k={1.45} color={C.amber} opacity={triIn} />)}
        {sixIn > 0.01 && <FanView f={FANS['3-6']} fold={0} o={[0, 0, 0]} k={1.3} color={C.red} opacity={sixIn} />}
        {/* squares → cube */}
        {sqIn > 0.01 && <FanView f={FANS['4-3']} fold={sqFold} o={sqo} k={1.3} color={C.amber} opacity={sqIn * (1 - sq4)} />}
        {sq4 > 0.01 && <FanView f={FANS['4-4']} fold={0} o={[0, 0, 0]} k={1.2} color={C.red} opacity={sq4} />}
        {sqIn > 0.01 && sqCube > 0.01 && <SolidView s={cube} o={at(sqo, -1.3, [-cube.c[0], -cube.c[1], -cube.c[2]])} k={1.3} opacity={sqIn * (1 - sq4)} rest={sqCube * 0.85} />}
        {/* pentagons → dodecahedron */}
        {pIn > 0.01 && <FanView f={FANS['5-3']} fold={pFold} o={po} k={DK} color={C.amber} opacity={pIn * (1 - p4)} />}
        {p4 > 0.01 && <FanView f={FANS['5-4']} fold={0} o={[0, -0.3, 0]} k={0.95} color={C.red} opacity={p4 * 0.8} />}
        {pIn > 0.01 && pSolid > 0.01 && <SolidView s={dd} o={at(po, -DK, [-dd.c[0], -dd.c[1], -dd.c[2]])} k={DK} opacity={pIn * (1 - p4)} rest={pSolid * 0.85} />}
        {/* hexagons and heptagons: flat or worse */}
        {hexIn > 0.01 && <FanView f={FANS['6-3']} fold={0} o={[0, -0.2, 0]} color={C.red} opacity={hexIn} />}
        {bigIn > 0.01 && <FanView f={FANS['7-3']} fold={0} o={[0, -0.4, 0]} color={C.red} opacity={bigIn * 0.8} />}
      </Stage3D>
      <div style={{ position: 'absolute', inset: 0, fontFamily: FONT, fontWeight: 800, textAlign: 'center', textShadow: '0 2px 16px rgba(3,6,16,0.9)' }}>
        {/* the cube corner's gap and sum */}
        <div style={{ position: 'absolute', ...label(at(cdown, CK, [0, -0.55, 0]), 10), fontSize: 46, color: C.violetL,
          opacity: cornerOn * enter(s, t.gap, 0.3) * (1 - enter(s, t.fold + 0.4, 0.3)) }}>{L.gap}</div>
        <div style={{ position: 'absolute', left: 60, right: 60, top: 575, fontSize: 52, color: C.amber,
          opacity: cornerOn * enter(s, t.unfold + 0.6, 0.3) }}>{FANS['4-3'].label}
          <span style={{ color: C.text, opacity: enter(s, t.less, 0.3) }}> {L.less}</span></div>
        {/* triangles */}
        {TRI.map(([k, x]) => <div key={k} style={{ position: 'absolute', ...label([x, -1.5, 0], 0), fontSize: 36, color: C.amber,
          opacity: triIn * enter(s, t.tri + 0.5, 0.3) }}>{FANS[k].label}</div>)}
        {[['3-6', sixIn, C.red, t.six], ['4-3', sqIn * (1 - sq4), C.amber, t.square], ['4-4', sq4, C.red, t.sqFour - 0.4], ['5-3', pIn * (1 - p4), C.amber, t.pent],
          ['5-4', p4, C.red, t.pFour - 0.4], ['6-3', hexIn, C.red, t.hex],
          ['7-3', bigIn, C.red, t.bigger]].map(([k, op, col, a]) =>
          <div key={k as string} style={{ position: 'absolute', left: 60, right: 60, top: 1210, fontSize: 52, color: col as string,
            opacity: (op as number) * enter(s, (a as number) + 0.4, 0.3) }}>{FANS[k as string].label}</div>)}
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
