// tesseract-shadow-2: "This cube is a 4D shadow". Backwards: open on the cube in a cube, say what it is, then work back
// from coordinates (a square, a cube, sixteen corners), count edges, squares and cubes, cast the shadow, turn it in four
// dimensions, then Hinton's name and Dalí's net. A 3D topic: an orbit camera, no MOMENT.
// Every vertex, count and label comes from data.json (compute.py); every timing from the voice (beats).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, Halo, SERIF, Solid, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 100);             // only the unit matters in 3D: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const L = D.labels;
type F = V3[];
const EXTRUDE = D.extrude as F[], PUSH = D.push as F[], TURNS = D.turns as F[], FINAL = D.final as F;
const EDGES = D.edges as [number, number, number][];
const CELLS = D.cells as { axis: number; val: number; verts: number[]; faces: number[][] }[];
const NET = D.net as V3[];

const t = {
  square: B.line('square'), cube: B.line('cube'), cubeW: B.word('cube', 'cube'), four: B.line('four'), doubles: B.word('four', 'doubles'),
  edges: B.line('edges'), example: B.line('example'), sixtyfour: B.word('example', 'sixty-four'), twice: B.line('twice'),
  thirty: B.word('twice', 'thirty-two'), squares: B.line('squares'), squaresN: B.line('squares-n'), twentyfour: B.word('squares-n', 'twenty-four'),
  cells: B.line('cells'), cellsN: B.line('cells-n'), eight: B.word('cells-n', 'eight'), light: B.line('light'), big: B.line('big'),
  small: B.line('small'), sides: B.line('sides'), turn: B.line('turn'), turnEnd: B.lineEnd('turn'), history: B.line('history'),
  dali: B.line('dali'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.6);

const blend = (frames: F[], u: number): F => {
  const m = Math.max(0, Math.min(1, u)) * (frames.length - 1), i = Math.min(frames.length - 2, Math.floor(m)), k = m - i;
  return frames[i].map((p, j) => [lerp(p[0], frames[i + 1][j][0], k), lerp(p[1], frames[i + 1][j][1], k), lerp(p[2], frames[i + 1][j][2], k)] as V3); };
const EXT_K = (s: number) => move(s, t.cubeW - 0.3, 1.3);
const PUSH_K = (s: number) => move(s, t.doubles, 1.5);
const TURN_AT = B.word('turn', 'turn') + 0.2, TURN_DUR = Math.max(1.5, t.turnEnd - TURN_AT - 0.2);
const verts = (s: number): F => {
  if (s >= t.dali) return FINAL;                         // the tesseract is hidden for the net, and comes back unturned
  if (s >= TURN_AT) return blend(TURNS, move(s, TURN_AT, TURN_DUR));
  if (PUSH_K(s) > 0) return blend(PUSH, PUSH_K(s));
  return blend(EXTRUDE, EXT_K(s)); };

// the camera: a slow orbit; closer in for the square, a little further out once the shadow has its inner cube
const camFn = (s: number): Cam => orbitCam({ az: -0.32 - 0.018 * s, el: lerp(0.12, 0.36, move(s, t.cube, 1.5)), fov: 32,
  framing: lerp(7.4, 7.2, move(s, t.four, 1.5)), target: [0, 0.4, 0] });

const Readout: React.FC<{ side: 'left' | 'right'; name: string; value: string; color?: string; opacity: number; top?: number }> =
  ({ side, name, value, color = C.text, opacity, top = 548 }) =>
  <div style={{ position: 'absolute', top, [side]: 64, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: -1.5, color, lineHeight: 1.05 }}>{value}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const V = verts(s);
  const tessOn = enter(s, t.square - 0.2, 0.5) * (1 - 0.7 * enter(s, t.history, 0.5)) * (1 - 0.3 * enter(s, t.dali, 0.4) - 0.7 * enter(s, t.dali, 0.4))
    + enter(s, t.payoff - 0.3, 0.5);
  const netOn = enter(s, t.dali + 0.2, 0.6) * exit(s, t.payoff, 0.4);
  const payoff = enter(s, t.payoff, 0.6);
  // what is lit, line by line
  const corner = enter(s, t.edges, 0.3) * exit(s, t.squares, 0.3);                    // corner 1111 and its four edges
  const sq = enter(s, t.squares, 0.35) * exit(s, t.cells, 0.3);
  const cellLit = enter(s, t.cells, 0.35) * exit(s, t.light, 0.3);
  const cyc = s < t.cellsN ? 1 : Math.min(7, Math.floor((s - t.cellsN) / Math.max(0.2, (t.light - t.cellsN - 0.3) / 8)));  // x = 1 first, then all eight
  const cellIdx = [1, 0, 2, 3, 4, 5, 6, 7][cyc] ?? 1;
  const bigOn = enter(s, t.big, 0.35) * exit(s, t.small + 0.2, 0.3), smallOn = enter(s, t.small, 0.35) * exit(s, t.sides, 0.3);
  const sidesOn = enter(s, t.sides, 0.35) * exit(s, t.turn, 0.3);
  const edgeCol = (e: [number, number, number]) => e[2] === 3 ? C.textSoft : D.w[e[0]] ? C.blueL : C.violetL;
  const edgeR = (e: [number, number, number]) => {
    const isCorner = corner > 0.5 && (e[0] === 15 || e[1] === 15);
    const outer = D.w[e[0]] && D.w[e[1]], inner = !D.w[e[0]] && !D.w[e[1]];
    return isCorner ? 13 : (bigOn > 0.5 && outer) || (smallOn > 0.5 && inner) ? 12 : 7; };
  const faceGrid = (q: number[]): V3[][] => [[V[q[0]], V[q[1]]], [V[q[3]], V[q[2]]]];
  // 2D labels pinned to the corners
  const cam = camAt(P, camFn, s);
  const [ox, oy] = project(cam, [0, 0, 0]);
  const showLbl = (b: number) => s < t.cube ? D.z[b] === 1 && D.w[b] === 1 : s < t.four ? D.w[b] === 1 : true;
  const lbl = (b: number) => s < t.cubeW + 0.6 ? L.l2[b] : s < t.doubles + 0.8 ? L.l3[b] : L.l4[b];
  const lblOn = enter(s, t.square + 0.4, 0.4) * exit(s, t.edges + 0.4, 0.4) + enter(s, t.light + 0.3, 0.4) * exit(s, t.sides, 0.3);
  const cornersV = s < t.cube + 0.6 ? L.corners[0] : s < t.doubles + 0.8 ? L.corners[1] : L.corners[2];
  const sumText = s < t.example ? '' : s < t.thirty ? (s >= t.sixtyfour ? L.edgeSum : '') : s < t.squares ? L.edgeHalf :
    s >= t.twentyfour && s < t.cells ? L.squareSum : s >= t.eight && s < t.light ? L.cubeSum : s >= t.big && s < t.small ? L.near :
    s >= t.small && s < t.sides ? L.far : '';
  const sumCol = s >= t.small && s < t.sides ? C.violetL : s >= t.big && s < t.small ? C.blueL : C.amber;
  const count = (at: number) => enter(s, at, 0.35) * exit(s, t.light + 0.6, 0.4);
  return (
    <AbsoluteFill>
      <Halo x={ox} y={oy} r={600} color={C.amber} opacity={0.75 * payoff} />
      <Stage3D P={P} cam={camFn}>
        {tessOn > 0.02 && EDGES.map((e, i) => { const a = V[e[0]], b = V[e[1]];
          if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.03) return null;
          const amber = corner > 0.5 && (e[0] === 15 || e[1] === 15);
          return <Tube key={i} path={[a, b]} r={edgeR(e)} color={amber ? C.amber : edgeCol(e)} opacity={Math.min(1, tessOn)} />; })}
        {tessOn > 0.02 && V.map((p, b) => <Ball key={b} at={p} r={b === 15 && corner > 0.5 ? 26 : 17} color={b === 15 && corner > 0.5 ? C.amber : D.w[b] ? C.blueL : C.violetL}
          opacity={Math.min(1, tessOn)} />)}
        {sq > 0.02 && <Surface grid={faceGrid(D.square)} color={C.amber} opacity={0.8 * sq} />}
        {cellLit > 0.02 && CELLS[cellIdx].faces.map((q, i) => <Surface key={i} grid={faceGrid(q)} color={C.amber} opacity={0.45 * cellLit} />)}
        {bigOn > 0.02 && CELLS[7].faces.map((q, i) => <Surface key={i} grid={faceGrid(q)} color={C.blueL} opacity={0.3 * bigOn} />)}
        {smallOn > 0.02 && CELLS[6].faces.map((q, i) => <Surface key={i} grid={faceGrid(q)} color={C.violetL} opacity={0.55 * smallOn} />)}
        {sidesOn > 0.02 && CELLS.filter(c => c.axis !== 3).map((c, j) => c.faces.filter(q => !q.every(b => D.w[b] === 1) && !q.every(b => D.w[b] === 0))
          .map((q, i) => <Surface key={j * 10 + i} grid={faceGrid(q)} color={j % 2 ? C.blueL : C.amber} opacity={0.32 * sidesOn} />))}
        {netOn > 0.02 && NET.map((c, i) => { const h = D.netSize / 2 * 0.96;
          return <Solid key={i} pts={[[c[0] - h, c[1] - h], [c[0] + h, c[1] - h], [c[0] + h, c[1] + h], [c[0] - h, c[1] + h]]} z={c[2]}
            depth={D.netSize * P.unit * 0.96} bevel={4} color={i < 4 ? C.blueL : C.violetL} opacity={netOn > 0.98 ? 1 : netOn} />; })}
      </Stage3D>
      <div style={{ position: 'absolute', inset: 0 }}>
        {V.map((p, b) => { if (!showLbl(b)) return null; const [x, y] = project(cam, p); const dx = x - ox, dy = y - oy, n = Math.hypot(dx, dy) || 1;
          const four = s >= t.light;
          return <div key={b} style={{ position: 'absolute', left: x + (dx / n) * 54 - 80, top: y + (dy / n) * 40 - 22, width: 160, textAlign: 'center',
            fontSize: D.w[b] || s < t.four ? 34 : 26, fontWeight: 800, color: D.w[b] ? C.text : C.violetL, opacity: lblOn * Math.min(1, tessOn),
            textShadow: '0 2px 12px rgba(3,6,16,0.95)' }}>
            {four ? <>{lbl(b).slice(0, 3)}<span style={{ color: C.amber }}>{lbl(b).slice(3)}</span></> : lbl(b)}</div>; })}
        <Readout side="left" name="corners" value={cornersV} opacity={enter(s, t.square + 0.3, 0.4) * exit(s, t.light + 0.6, 0.4)} />
        <Readout side="right" name="edges" value={L.edges} color={C.amber} opacity={count(t.thirty)} />
        <Readout side="right" name="squares" value={L.squares} color={C.amber} opacity={count(t.twentyfour)} top={680} />
        <Readout side="right" name="cubes" value={L.cubes} color={C.amber} opacity={count(t.eight)} top={812} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1268, textAlign: 'center', fontSize: 54, fontWeight: 800, color: sumCol,
          opacity: sumText ? 1 : 0, textShadow: '0 2px 16px rgba(3,6,16,0.95)' }}>{sumText}</div>
        {/* the history line, and Dalí's: a name and a year, set like a caption in a book */}
        {[[t.history, t.dali, L.hinton, L.hintonYear, P.cy - 60], [t.dali, t.payoff, L.dali, L.daliYear, 1170]].map(([a, b, name, year, top], i) =>
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: top as number, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 62,
            color: C.text, textShadow: '0 2px 20px rgba(3,6,16,0.95)', opacity: enter(s, (a as number) + 0.2, 0.4) * exit(s, b as number, 0.3) }}>
            {name}<span style={{ fontStyle: 'normal', fontSize: 52, color: C.amber, marginLeft: 22 }}>{year}</span></div>)}
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.cubeW - 0.3, kind: 'whoosh', volume: 0.14 }, { at: t.doubles, kind: 'whoosh', volume: 0.16 }, { at: t.thirty, kind: 'pop', volume: 0.22 },
      { at: t.twentyfour, kind: 'pop', volume: 0.22 }, { at: t.eight, kind: 'pop', volume: 0.22 }, { at: TURN_AT, kind: 'whoosh', volume: 0.16 },
      { at: t.payoff + 0.2, kind: 'chime', volume: 0.25 }]}>
    <Scene />
  </TeachShell>;
