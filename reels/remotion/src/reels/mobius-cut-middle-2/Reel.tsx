// mobius-cut-middle-2 — "Cut it down the middle. How many pieces?": a Möbius strip is cut along its centre line; what's
// left is one band that takes two laps to close, twice as long and half as wide, and painting one face leaves blue
// showing: it has two sides. A 3D topic (topics.json visual "3d"): orbit camera, no MOMENT. Every vertex and label comes
// from data.json (compute.py); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, Stage3D, Surface, TeachShell, Tube, beats, camAt, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 155);             // only the unit matters here: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  ask: B.line('ask'), guess: B.line('guess'), cut: B.line('cut'), back: B.word('cut', 'back'), paint: B.line('paint'),
  lap: B.line('lap'), lapWord: B.word('lap', 'lap'), lap2: B.line('lap2'), home: B.word('lap2', 'back'), piece: B.word('lap2', 'piece'),
  long: B.line('long'), side: B.line('side'), close: B.line('close'),
};
export const REVEAL_AT = t.close;           // the title swaps to the answer on the last line

const G0 = D.grid0 as V3[][], GG = D.gridG as V3[][], PAINT = D.paint as V3[][], CUT = D.cut as V3[], BRUSH = D.brush as V3[];
const LAP = D.lapRows, ROWS = D.rows;

const at = (path: V3[], k: number): V3 => {         // a point k (fractional index) along a sampled path
  const i = Math.max(0, Math.min(path.length - 2, Math.floor(k))), f = Math.max(0, Math.min(1, k - i));
  return [lerp(path[i][0], path[i + 1][0], f), lerp(path[i][1], path[i + 1][1], f), lerp(path[i][2], path[i + 1][2], f)]; };

// the cut: the scissors go once round the centre line on "cut" → "back"; behind them the gap opens
const cutK = (s: number) => move(s, t.cut + 0.2, Math.max(1.2, t.back - t.cut));
// the paint: lap one on "paint" → "lap", lap two on "lap2" → "back"
const paintK = (s: number) => LAP * (move(s, t.paint + 0.3, t.lapWord - t.paint - 0.3) + move(s, t.lap2 + 0.1, t.home - t.lap2 - 0.1));

const bandAt = (c: number): V3[][] => G0.map((row, i) => {
  const pos = (i % LAP) / LAP, w = Math.max(0, Math.min(1, (c * 1.05 - pos) / 0.05));
  return row.map((p, j) => [lerp(p[0], GG[i][j][0], w), lerp(p[1], GG[i][j][1], w), lerp(p[2], GG[i][j][2], w)] as V3); });

const camFn = (s: number): Cam => {
  const low = move(s, t.side, 1.4);
  return orbitCam({ az: -0.4 + 0.05 * s, el: lerp(0.72, 0.32, low), fov: 32, framing: lerp(5.7, 5.5, low) }); };

const SFX: Sfx[] = [
  { at: t.back, kind: 'tick', volume: 0.25 },
  { at: t.lapWord, kind: 'pop', volume: 0.3 },
  { at: t.home, kind: 'chime', volume: 0.3 },
];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const c = cutK(s), band = bandAt(c);
  const k = paintK(s), kr = Math.min(ROWS - 1, k);
  const painted: V3[][] = kr > 0.05 ? [...PAINT.slice(0, Math.floor(kr) + 1), ...(kr % 1 > 0.01 ? [PAINT[Math.floor(kr)].map((p, j) => {
    const q = PAINT[Math.min(ROWS - 1, Math.floor(kr) + 1)][j], f = kr % 1; return [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)] as V3; })] : [])] : [];
  // the cut line: drawn out on "ask", eaten by the scissors on "cut"
  const drawn = move(s, t.ask + 0.2, 1.2), n = CUT.length - 1;
  const lineFrom = c * n, lineTo = drawn * n;
  const cutPath: V3[] = lineTo - lineFrom > 0.5 ? [at(CUT, lineFrom), ...CUT.slice(Math.ceil(lineFrom), Math.floor(lineTo) + 1), at(CUT, lineTo)] : [];
  const scissors = at(CUT, c * n), scIn = enter(s, t.cut, 0.3) * exit(s, t.back + 0.8, 0.4);
  const brush = at(BRUSH, kr), brIn = enter(s, t.paint + 0.1, 0.3) * exit(s, t.long + 0.4, 0.4);
  // 2D: labels pinned to 3D points, and a readout under the strip
  const cam = camAt(P, camFn, s);
  const guessIn = enter(s, t.guess, 0.3) * exit(s, t.cut + 0.3, 0.3);
  const [hx, hy] = project(cam, BRUSH[LAP]);
  const lapIn = enter(s, t.lapWord, 0.3) * exit(s, t.lap2 + 0.3, 0.3);
  const read = s < t.home + 0.2 ? '' : s < t.piece ? D.labels.lap2 : s < t.long ? D.labels.pieces : s < t.side ? `${D.labels.long} · ${D.labels.wide}` : D.labels.sides;
  const readCol = s >= t.side ? C.blueL : C.amber;

  return <TeachShell vo={vo} title="Cut it down the middle. How many *pieces*?" reveal={{ at: REVEAL_AT, text: 'Still *one piece*, now with _two sides_' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} cam={camFn}>
        <Surface grid={band} color={C.blueL} opacity={enter(s, 0.15, 0.5)} />
        {painted.length > 1 && <Surface grid={painted} color={C.amber} />}
        {cutPath.length > 1 && <Tube path={cutPath} r={7} color={C.violetL} />}
        <Ball at={scissors} r={20} color={C.text} opacity={scIn} />
        <Ball at={brush} r={18} color={C.text} opacity={brIn} />
      </Stage3D>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1236, textAlign: 'center', fontFamily: FONT, fontSize: 48,
        fontWeight: 800, color: C.violetL, opacity: guessIn }}>{D.labels.guess}</div>
      <div style={{ position: 'absolute', left: hx - 150, width: 300, top: hy + 26, textAlign: 'center', fontFamily: FONT, fontSize: 42,
        fontWeight: 800, color: C.amber, opacity: lapIn }}>{D.labels.lap1}</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1236, textAlign: 'center', fontFamily: FONT, fontSize: 48, fontWeight: 800,
        color: readCol, opacity: read ? 1 : 0 }}>{read}</div>
    </AbsoluteFill>
  </TeachShell>; };
