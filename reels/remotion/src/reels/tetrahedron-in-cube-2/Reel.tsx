// tetrahedron-in-cube-2: "This pyramid is exactly a third of its cube". Four corners of a cube make a regular tetrahedron;
// the four corner pyramids left over are a sixth each, so the middle is 1 - 4/6 = 1/3.
// A 3D topic: a slow orbit (checked on the stage at every angle in compute.py), no MOMENT.
// Cold open: line 1 plays over the payoff picture (the amber tetrahedron glowing in its cube), then the reel builds it.
// Every vertex, number and label comes from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 150);              // only the unit matters: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type Piece = { v: V3; dir: V3; faces: V3[][][]; out: V3[][][]; base: V3[][]; height: V3[]; centre: V3 };
const PIECES = D.pieces as unknown as Piece[];
const L = D.labels;
const O = D.orbit;

const t = {
  corners: B.line('corners'), join: B.line('join'), same: B.line('same'), left: B.line('left'), pull: B.word('left', 'pull'),
  four1: B.word('left', 'four'), piece: B.line('piece'), base: B.word('piece', 'base'), height: B.word('piece', 'height'),
  sixth: B.line('sixth'), sixthW: B.word('sixth', 'sixth'), four: B.line('four'), sub: B.line('sub'), two: B.word('sub', 'two'),
  payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.0);

const camFn = (s: number): Cam => orbitCam({ az: lerp(O.az0, O.az1, Math.min(1, s / END_AT)), el: O.el, fov: O.fov, framing: O.framing, target: O.target as V3 });

const lerpGrid = (a: V3[][], b: V3[][], k: number): V3[][] =>
  a.map((row, i) => row.map((p, j) => [lerp(p[0], b[i][j][0], k), lerp(p[1], b[i][j][1], k), lerp(p[2], b[i][j][2], k)] as V3));
const off = (p: V3, d: V3, k: number): V3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 600, [side]: 70, textAlign: side, opacity }}>{/* under the two-line title block */}
    <div style={{ fontFamily: SERIF, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontFamily: FONT, fontSize: 56, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Pin: React.FC<{ at: [number, number]; color: string; size?: number; opacity: number; children: React.ReactNode }> = ({ at, color, size = 44, opacity, children }) =>
  <div style={{ position: 'absolute', left: at[0] - 150, width: 300, top: at[1] - size * 0.6, textAlign: 'center', fontFamily: FONT, fontSize: size,
    fontWeight: 800, color, opacity, textShadow: '0 2px 14px rgba(3,6,16,0.95)' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const c = camAt(P, camFn, s);
  const cubeOn = enter(s, 0.2, 0.5);
  const cornerOn = (k: number) => enter(s, t.corners + 0.5 + 0.35 * k, 0.3);
  const edgeOn = (k: number) => move(s, t.join + 0.2 + 0.3 * k, 0.4);
  const samePulse = enter(s, t.same, 0.3) * exit(s, t.left, 0.3);
  const tetOn = enter(s, t.left, 0.5);
  const piecesOn = enter(s, t.left + 0.1, 0.4) * (1 - enter(s, t.two, 0.6));
  const explodeK = move(s, t.pull, 1.2);
  const focus = enter(s, t.piece, 0.3) * (1 - enter(s, t.four, 0.4));         // piece 0 alone, the rest dimmed
  const payoff = enter(s, t.payoff, 0.6);
  const E = D.explode * explodeK;
  const p0 = PIECES[0];
  const baseOn = enter(s, t.base, 0.3) * exit(s, t.four, 0.3), heightOn = enter(s, t.height, 0.3) * exit(s, t.four, 0.3);
  const sixthOn = (k: number) => k === 0 ? enter(s, t.sixthW, 0.3) * exit(s, t.sub + 0.3, 0.3) : enter(s, t.four + 0.3 * k, 0.3) * exit(s, t.sub + 0.3, 0.3);
  const baseMid: V3 = p0.base[Math.floor(p0.base.length * 0.66)][Math.floor(p0.base.length * 0.33)];
  const hMid: V3 = [(p0.height[0][0] + p0.height[1][0]) / 2, (p0.height[0][1] + p0.height[1][1]) / 2, (p0.height[0][2] + p0.height[1][2]) / 2];

  return (
    <AbsoluteFill>
      <Halo x={540} y={1000} r={500} color={C.amber} opacity={0.75 * payoff} />
      <Stage3D P={P} cam={camFn}>
        {(D.cubeFaces as V3[][][]).map((f, k) => <Surface key={'f' + k} grid={f} color={C.blueL} opacity={0.16 * cubeOn * (1 - 0.4 * tetOn)} />)}
        {(D.cubeEdges as V3[][]).map((e, k) => <Tube key={'c' + k} path={e} r={6} color={C.blueL} opacity={cubeOn} />)}
        {(D.tetCorners as V3[]).map((p, k) => <Ball key={'b' + k} at={p} r={26} color={C.amber} opacity={cornerOn(k) * (1 - 0.6 * tetOn)} />)}
        {(D.tetEdges as V3[][]).map((e, k) => edgeOn(k) > 0.02 &&
          <Tube key={'e' + k} path={[e[0], [lerp(e[0][0], e[1][0], edgeOn(k)), lerp(e[0][1], e[1][1], edgeOn(k)), lerp(e[0][2], e[1][2], edgeOn(k))]]}
            r={10 + 6 * samePulse} color={C.amber} />)}
        {(D.tetFaces as V3[][][]).map((f, k) => <Surface key={'t' + k} grid={f} color={C.amber} opacity={tetOn * (0.7 + 0.3 * payoff)} />)}
        {piecesOn > 0 && PIECES.map((pc, k) => {
          const dim = k === 0 ? 1 : 1 - 0.75 * focus;
          return pc.faces.map((f, j) => <Surface key={'p' + k + j} grid={lerpGrid(f, pc.out[j], explodeK)} color={C.violetL} opacity={piecesOn * 0.85 * dim} />); })}
        {baseOn > 0 && <Surface grid={p0.base.map(row => row.map(p => off(off(p, p0.dir, E), [0, 0, Math.sign(p0.v[2])], 0.03)))} color={C.blueL} opacity={baseOn * piecesOn} />}
        {heightOn > 0 && <Tube path={p0.height.map(p => off(p, p0.dir, E))} r={12} color={C.green} opacity={heightOn * piecesOn} />}
      </Stage3D>
      <Pin at={project(c, off(baseMid, p0.dir, E + 0.15))} color={C.blueL} size={50} opacity={baseOn * piecesOn}>{L.base}</Pin>
      <Pin at={project(c, off(hMid, p0.dir, E + 0.35))} color={C.green} size={50} opacity={heightOn * piecesOn}>{L.height}</Pin>
      {PIECES.map((pc, k) => <Pin key={k} at={project(c, off(pc.centre, pc.dir, 0.25))} color={C.text} size={48} opacity={sixthOn(k)}>{L.sixth}</Pin>)}
      <Readout side="left" name="edges" opacity={enter(s, t.same, 0.3) * exit(s, t.piece, 0.3)}>
        <span style={{ color: C.amber }}>{L.same}</span>
      </Readout>
      <Readout side="left" name="one corner" opacity={enter(s, t.sixth, 0.3) * exit(s, t.four, 0.3)}>
        <span style={{ color: C.violetL }}>{L.piece}</span>
      </Readout>
      <Readout side="left" name="four corners" opacity={enter(s, t.four, 0.3) * exit(s, t.sub, 0.3)}>
        <span style={{ color: C.violetL }}>{L.four}</span>
      </Readout>
      <Readout side="left" name="the middle" opacity={enter(s, t.sub, 0.3)}>
        <span style={{ color: C.text }}>{s < t.payoff ? L.sub : L.third}</span>
      </Readout>
    </AbsoluteFill>); };

const SFX: Sfx[] = [
  ...[0, 1, 2, 3].map(k => ({ at: t.corners + 0.5 + 0.35 * k, kind: 'tick' as const, volume: 0.18 })),
  { at: t.pull, kind: 'whoosh', volume: 0.18 }, { at: t.sixthW, kind: 'pop', volume: 0.22 }, { at: t.payoff, kind: 'chime', volume: 0.25 },
];

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
