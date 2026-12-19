// moon-phases-2: "The Moon is always half lit", even as a thin crescent. A 3D topic: an orbit camera, no MOMENT.
// Sunlight from the left lights one half of a ball; send it round the Earth and the lit half keeps facing the Sun, while
// the share of it Earth sees grows: about 15% an eighth of the way round, half at a quarter, all of it at full moon.
// Cold open: the payoff picture (eight Moons round the orbit, every one half lit, each with the face Earth sees).
// Every vertex, colour boundary, face outline and percentage from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 110);              // only the unit matters in 3D: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const L = D.labels;
const t = {
  ball: B.line('ball'), half: B.word('ball', 'half'), orbit: B.line('orbit'), faces: B.word('orbit', 'faces'),
  thin: B.line('thin'), thinPct: B.word('thin', 'fifteen'), quarter: B.line('quarter'), quarterHalf: B.word('quarter', 'half'),
  full: B.line('full'), fullMoon: B.word('full', 'full'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.3);

const GRID = D.grid as V3[][]; const COLS = D.colors as string[][];
const moonPos = (E: number): V3 => { const e = (E * Math.PI) / 180; return [-D.RO * Math.cos(e), 0, D.RO * Math.sin(e)]; };
const at = (c: V3, g: V3[][]) => g.map(row => row.map(p => [p[0] + c[0], p[1] + c[1], p[2] + c[2]] as V3));

// the Moon's elongation: a full lap on 'orbit' (back to new moon), then an eighth, a quarter, halfway round
const lapDur = Math.max(1.6, t.thin - t.orbit - 0.6);
const elong = (s: number) => 360 * move(s, t.orbit + 0.4, lapDur) + 45 * move(s, t.thin, 1.0) + 45 * move(s, t.quarter, 1.0) + 90 * move(s, t.full, 1.2);

// the camera: close on the lone ball, pulling out over the orbit, rising a little for the eight Moons at the end
const camFn = (s: number): Cam => {
  const out = move(s, t.orbit, 1.6), up = move(s, t.payoff, 1.2);
  const m = moonPos(0);
  return orbitCam({ az: -0.06 + 0.012 * s, el: lerp(0.32, 0.92, out) + 0.2 * up, fov: 32,
    framing: lerp(2.3, 9.2, out) + 2.0 * up, target: [lerp(m[0], 0, out), 0, lerp(m[2], 0.9, out) - 1.2 * up] }); };

const INSET = { x: 140, y: 1245, r: 72 };
const discPath = (pts: number[][], cx: number, cy: number, r: number) =>
  'M' + pts.map(([x, y]) => `${(cx + r * x).toFixed(1)},${(cy - r * y).toFixed(1)}`).join('L') + 'Z';
const discAt = (E: number) => (D.discs as number[][][])[Math.round((((E % 360) + 360) % 360) / D.discStep)];

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const c = camAt(P, camFn, s);
  const E = elong(s), m = moonPos(E);
  const world = enter(s, t.orbit, 0.6);                       // Earth and the orbit
  const sight = enter(s, t.thin, 0.4) * exit(s, t.payoff + 0.3, 0.4);
  const inset = enter(s, t.thin + 0.3, 0.4) * exit(s, t.payoff + 0.3, 0.4);
  const eight = enter(s, t.payoff + 0.2, 0.6);
  const pct = s < t.quarter ? L.pct.thin : s < t.full ? L.pct.quarter : L.pct.full;
  const pctOn = s < t.quarter ? enter(s, t.thin + 0.9, 0.3) : s < t.full ? enter(s, t.quarter + 0.9, 0.3) : enter(s, t.full + 1.0, 0.3);
  const halfTag = enter(s, t.half, 0.3) * exit(s, t.orbit + 0.4, 0.3);
  const er = D.RE * 1.0;
  const toMoon = Math.hypot(m[0], m[2]);
  const sightPath: V3[] = [[m[0] * er / toMoon, 0, m[2] * er / toMoon], [m[0] * (1 - D.RM / toMoon), 0, m[2] * (1 - D.RM / toMoon)]];
  const [sx, sy] = project(c, [-6.1, 0, -2.4]);
  const [ex, ey] = project(c, [0, 0, D.RE * 1.25]);
  const [mx, my] = project(c, m);

  return (
    <AbsoluteFill>
      <Halo x={mx} y={my} r={260} color={C.amber} opacity={0.5 * halfTag} />
      <Stage3D P={P} cam={camFn}>
        {(D.rays as V3[][]).map((r, i) => <Tube key={i} path={r} r={6} color={C.amber} opacity={0.85 * enter(s, t.ball, 0.5)} />)}
        <Tube path={D.orbit as V3[]} r={4} color={C.muted} opacity={0.9 * world} />
        <Ball at={[0, 0, 0]} r={D.RE * P.unit} color={C.blueL} opacity={world} />
        {sight > 0 && <Tube path={sightPath} r={5} color={C.violetL} opacity={sight} />}
        <Surface grid={at(m, GRID)} colors={COLS} opacity={enter(s, 0.1, 0.4)} />
        {eight > 0 && (D.eight as number[]).filter(e => e !== 180).map(e =>
          <Surface key={e} grid={at(moonPos(e), GRID)} colors={COLS} opacity={eight} />)}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        {/* the face Earth sees at the followed Moon */}
        <g opacity={inset}>
          <circle cx={INSET.x} cy={INSET.y} r={INSET.r} fill="#28324c" />
          <path d={discPath(discAt(E), INSET.x, INSET.y, INSET.r)} fill="#fcd34d" />
        </g>
        {/* the payoff: each of the eight Moons with the face Earth sees, just outside the orbit */}
        {(D.eight as number[]).map(e => { const [x, y] = project(c, moonPos(e).map(v => v * 1.36) as V3);
          return <g key={e} opacity={eight}>
            <circle cx={x} cy={y} r={40} fill="#28324c" stroke={C.line} strokeWidth={2} />
            <path d={discPath(discAt(e), x, y, 40)} fill="#fcd34d" /></g>; })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, fontFamily: FONT, fontWeight: 800 }}>
        <div style={{ position: 'absolute', left: Math.max(60, sx - 110), top: Math.max(480, sy - 70), fontFamily: SERIF, fontSize: 34,
          letterSpacing: 4, textTransform: 'uppercase', color: C.amber, opacity: enter(s, t.ball, 0.5) * (1 - eight) }}>{L.sun}</div>
        <div style={{ position: 'absolute', left: ex - 120, width: 240, top: ey - 6, textAlign: 'center', fontSize: 36, color: C.blueL,
          opacity: world * (1 - eight) }}>{L.earth}</div>
        <div style={{ position: 'absolute', left: mx - 120, width: 240, top: my - 66 - 0.5 * D.RM * 990 / 2.3, textAlign: 'center', fontSize: 52,
          color: C.amber, opacity: halfTag }}>½ {L.lit}</div>
        <div style={{ position: 'absolute', left: INSET.x + INSET.r + 30, top: INSET.y - 82, fontFamily: SERIF,
          fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: C.violetL, fontWeight: 500, opacity: inset }}>{L.fromEarth}</div>
        <div style={{ position: 'absolute', left: INSET.x + INSET.r + 30, top: INSET.y - 36, fontSize: 60, color: C.amber, opacity: inset * pctOn }}>
          {pct}<span style={{ fontSize: 40, color: C.textSoft, marginLeft: 12 }}>{L.lit}</span></div>
        <div style={{ position: 'absolute', right: 130, top: 1300, fontSize: 26, fontWeight: 600, color: C.muted, opacity: world }}>{L.scale}</div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.orbit + 0.4, kind: 'whoosh', volume: 0.16 }, { at: t.thinPct, kind: 'tick' }, { at: t.quarterHalf, kind: 'tick' },
      { at: t.fullMoon, kind: 'pop', volume: 0.22 }, { at: t.payoff + 0.2, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
