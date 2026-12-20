// cube-hexagon-slice-2: "A cube hides a perfect hexagon". Wrong-guess shape: a level cut gives a square, a corner cut a
// triangle, so "four sides at most" sounds right; sliding the tilted cut to the middle clips the triangle into six sides,
// one per face, each half a face diagonal, every corner 120°. Payoff: the cube comes apart on the hexagon.
// A 3D topic (topics.json visual "3d"): orbit camera, no MOMENT. Every vertex and label comes from data.json (compute.py);
// every beat from the voice (beats).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 110);             // only the unit matters for a 3D topic: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  level: B.line('level'), cutLevel: B.word('level', 'level'), square: B.word('level', 'square'),
  corner: B.line('corner'), tip: B.word('corner', 'tip'), triangle: B.word('corner', 'triangle'),
  guess: B.line('guess'), every: B.word('guess', 'every'),
  slide: B.line('slide'), slideW: B.word('slide', 'slide'),
  clip: B.line('clip'), six: B.word('clip', 'six'), clipEnd: B.lineEnd('clip'),
  mid: B.line('mid'), diagonal: B.word('mid', 'diagonal'), half: B.word('mid', 'half'),
  angle: B.line('angle'), hundred: B.word('angle', 'hundred'),
  payoff: B.line('payoff'), cube: B.word('payoff', 'cube'), hexW: B.word('payoff', 'hexagon'),
};
export const REVEAL_AT = t.payoff;
// the cold open: the cube apart on its glowing hexagon (the payoff picture), under line 1
export const COLD_OPEN = coldOpen(vo, t.hexW + 0.6);

type Grid = V3[][];
const FACES = D.faces as Grid[];
const EDGES = D.edges as V3[][];
const SECTIONS = D.sections as V3[][];
const HEX = D.hex as V3[];
const LOWER = D.lower as Grid[], UPPER = D.upper as Grid[];
const LOWERF = D.lowerFaces as V3[][];
const N = D.normal as V3;
const L = D.labels;
const NK = SECTIONS.length;

// the slide: k from 5/2 (corner triangle) to 3/2 (the middle) between "slide" and "six"
const slideK = (s: number) => move(s, t.slideW, t.six - t.slideW);
const sectionAt = (m: number): V3[] => {
  const x = m * (NK - 1), i = Math.min(NK - 2, Math.floor(x)), f = x - i;
  return SECTIONS[i].map((p, j) => [lerp(p[0], SECTIONS[i + 1][j][0], f), lerp(p[1], SECTIONS[i + 1][j][1], f), lerp(p[2], SECTIONS[i + 1][j][2], f)] as V3); };
const fan = (poly: V3[]): Grid => {
  const c: V3 = [0, 1, 2].map(i => poly.reduce((a, p) => a + p[i], 0) / poly.length) as V3;
  const ring = [...poly, poly[0]]; return [ring.map(() => c), ring]; };
const shift = (g: Grid, d: number): Grid => g.map(r => r.map(p => [p[0] + N[0] * d, p[1] + N[1] * d, p[2] + N[2] * d] as V3));
const mid = (a: V3, b: V3, k = 0.5): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// the camera: a three-quarter view toward the clipped corner, easing round toward the diagonal as the hexagon forms, then
// down and to the side for the payoff, so the two halves visibly part
const camFn = (s: number): Cam => {
  const toHex = move(s, t.slideW, t.six - t.slideW), toEnd = move(s, t.payoff, 1.4);
  return orbitCam({ az: lerp(lerp(0.5, 0.72, toHex), 0.6, toEnd) + 0.008 * s, el: lerp(lerp(0.42, 0.5, toHex), 0.66, toEnd), fov: 30,
    framing: lerp(9.6, 11.8, toEnd) }); };

const SFX: Sfx[] = [
  { at: t.cutLevel, kind: 'pop', volume: 0.25 }, { at: t.tip, kind: 'whoosh', volume: 0.18 },
  { at: t.slideW, kind: 'whoosh', volume: 0.18 }, { at: t.six, kind: 'tick', volume: 0.3 }, { at: t.cube, kind: 'chime', volume: 0.3 },
];

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 560, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Pin: React.FC<{ at: [number, number]; color: string; size?: number; opacity: number; children: React.ReactNode }> = ({ at, color, size = 40, opacity, children }) =>
  <div style={{ position: 'absolute', left: at[0] - 160, width: 320, top: at[1] - size * 0.62, textAlign: 'center', fontFamily: FONT, fontSize: size,
    fontWeight: 800, color, opacity, textShadow: '0 2px 14px rgba(3,6,16,0.95), 0 0 4px rgba(3,6,16,0.9)' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const cam = camAt(P, camFn, s);
  const k = slideK(s);
  const apart = move(s, t.cube - 0.2, 1.1);              // the halves part along the hexagon's normal
  const split = apart > 0;
  const lift = 3.2 * apart;                               // the top half lifts off toward us and fades

  // the sections: the level square, then the tilted cut sliding in
  const levelOn = enter(s, t.cutLevel, 0.35) * exit(s, t.tip + 0.1, 0.35);
  const tiltOn = enter(s, t.tip + 0.1, 0.4);
  const sec = sectionAt(k);
  const sides = s < t.tip + 0.1 ? L.sides.level : k < 0.5 ? L.sides.corner : L.sides.hex;
  const sidesCol = s < t.tip + 0.1 ? C.text : k < 0.5 ? C.text : C.amber;

  // "every face is a square": the face toward us lights up; "one per face": the faces light in turn with their sides
  const facePulse = (i: number) => {
    const guessHl = i === 1 ? enter(s, t.every, 0.3) * exit(s, t.slideW, 0.4) : 0;
    const order = (D.sideFace as number[]).indexOf(i);
    const at = t.six + 0.25 + order * ((t.clipEnd - t.six - 0.2) / 6);
    const sixHl = order >= 0 ? enter(s, at, 0.2) * exit(s, at + 0.55, 0.3) : 0;
    return Math.max(guessHl, sixHl); };
  const sideLit = (j: number) => {
    const at = t.six + 0.25 + j * ((t.clipEnd - t.six - 0.2) / 6);
    return enter(s, at, 0.2); };
  const sidesOn = s >= t.six + 0.2 && !split;

  // "half a diagonal": the diagonal of the face x = 1 (violet) and the hexagon side on that face (amber)
  const diagOn = enter(s, t.half - 0.3, 0.35) * exit(s, t.angle + 0.3, 0.4);
  const so = D.sideOnX1 as number;
  const sa = HEX[so], sb = HEX[(so + 1) % 6];
  const D0 = (D.diag as V3[])[0], D1 = (D.diag as V3[])[1];

  // 2D: readouts and pinned labels
  const sidesRead = enter(s, t.cutLevel, 0.3) * exit(s, t.payoff, 0.4);
  const angleOn = enter(s, t.hundred - 0.1, 0.35) * exit(s, t.payoff, 0.4);
  const cx = HEX.reduce((a, p) => [a[0] + p[0] / 6, a[1] + p[1] / 6, a[2] + p[2] / 6], [0, 0, 0] as number[]) as V3;
  const payoff = enter(s, t.cube, 0.6);

  return (
    <AbsoluteFill>
      <Halo x={540} y={850} r={520} color={C.amber} opacity={0.85 * payoff} />
      <Stage3D P={P} cam={camFn}>
        {/* the whole cube: translucent faces and lit edges, until it comes apart */}
        {!split && FACES.map((g, i) => { const h = facePulse(i);
          return <Surface key={i} grid={g} color={h > 0.02 ? C.violetL : C.blueL} opacity={0.16 + 0.42 * h} />; })}
        {!split && EDGES.map((e, i) => <Tube key={'e' + i} path={e} r={7} color={C.blueL} />)}
        {/* the cuts */}
        {levelOn > 0 && <Surface grid={D.level as Grid} color={C.amber} opacity={levelOn} />}
        {tiltOn > 0 && !split && <Surface grid={fan(sec)} color={C.amber} opacity={tiltOn} />}
        {tiltOn > 0 && !split && <Tube path={[...sec, sec[0]]} r={9} color={C.amber} opacity={tiltOn} />}
        {/* six sides, lit one by one with their faces */}
        {sidesOn && HEX.map((p, j) => <Tube key={'s' + j} path={[p, HEX[(j + 1) % 6]]} r={15} color={C.amber} opacity={sideLit(j)} />)}
        {/* the face diagonal the side is half of */}
        {diagOn > 0 && <Tube path={[D0, D1]} r={13} color={C.violetL} opacity={diagOn} />}
        {diagOn > 0 && <Tube path={[sa, sb]} r={20} color={C.amber} opacity={diagOn} />}
        {/* the payoff: the two halves, parting along the hexagon */}
        {split && LOWER.map((g, i) => <Surface key={'l' + i} grid={g} color={C.blueL} opacity={0.4} />)}
        {split && LOWERF.map((f, i) => <Tube key={'lf' + i} path={[...f, f[0]]} r={7} color={C.blueL} />)}
        {split && <Surface grid={D.hexFan as Grid} color={C.amber} />}
        {split && <Tube path={[...HEX, HEX[0]]} r={13} color={C.amber} />}
        {split && apart < 0.98 && UPPER.map((g, i) => <Surface key={'u' + i} grid={shift(g, lift)} color={C.violetL} opacity={0.45 * (1 - apart)} />)}
      </Stage3D>
      <Readout side="left" name="sides" opacity={sidesRead}><span style={{ color: sidesCol }}>{sides}</span></Readout>
      <Readout side="right" name="each corner" opacity={angleOn}><span style={{ color: C.amber }}>{L.angle}</span></Readout>
      {/* half a diagonal: the two lengths, pinned to their segments */}
      <Pin at={project(cam, mid(D0, D1, 0.2))} color={C.violetL} opacity={diagOn}>{L.diag}</Pin>
      <Pin at={project(cam, mid(mid(sa, sb), cx, -0.55))} color={C.amber} opacity={enter(s, t.half, 0.3) * exit(s, t.angle + 0.3, 0.4)}>{L.side}</Pin>
      {/* every corner: 120°, pinned just inside each corner */}
      {HEX.map((p, j) => <Pin key={j} at={project(cam, mid(p, cx, 0.3))} color={C.text} size={34}
        opacity={enter(s, t.hundred + 0.08 * j, 0.25) * exit(s, t.payoff, 0.4)}>{L.angle}</Pin>)}
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
