// light-wave-fields-2: "Light never wiggles the way it goes". A frozen snapshot of a plane light wave: the electric field
// (blue) swings up and down, the magnetic field (violet, drawn as c·B) swings sideways, in step; looking down the beam
// the two make a cross. A 3D topic: orbit camera, no MOMENT. Every vertex and value comes from data.json (compute.py);
// every beat from the voice. Nothing moves along the beam: the wave is a snapshot, so no speed factor is claimed.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 175);             // only the unit matters: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  electric: B.line('electric'), ask: B.line('ask'), answer: B.line('answer'), sideways: B.word('answer', 'sideways'),
  together: B.line('together'), peaks: B.word('together', 'peaks'), size: B.line('size'), divide: B.word('size', 'divide'),
  micro: B.word('size', 'microtesla'), endon: B.line('endon'), cross: B.word('endon', 'cross'), payoff: B.line('payoff'),
  payoffEnd: B.lineEnd('payoff'),
};
export const REVEAL_AT = t.payoff;
// the cold open: the payoff picture (both waves from the side, the halo) under line 1, then the rewind
export const COLD_OPEN = coldOpen(vo, Math.max(t.payoff + 1.4, t.payoffEnd - 0.2));

const L = D.labels;
type Row = V3[];
const EG = D.eGrid as Row[], BG = D.bGrid as Row[], EC = D.eCurve as V3[], BC = D.bCurve as V3[];
const AX = D.axis as V3[], CONE = D.cone as Row[];
const PEAK = D.peaks[D.peaks.length - 1], AMP = D.amp;

// grow a wave along the beam: the first k of its samples
const upTo = <T,>(rows: T[], k: number): T[] => rows.slice(0, Math.max(0, Math.round(k * rows.length)));
const eK = (s: number) => move(s, t.electric, 1.4);
const bK = (s: number) => move(s, t.sideways, 1.3);

// the camera: from the front-left and a little above; it rises on the question (room for the answer to swing into),
// turns to look straight down the beam on "Look straight down", and comes back for the payoff
const END_ON = { az: -Math.PI / 2 + 0.07, el: 0.07, framing: 5.4, fov: 20 };
const camFn = (s: number): Cam => {
  const rise = move(s, t.ask, 1.2);
  const down = move(s, t.endon - 0.1, 1.3) - move(s, t.payoff + 0.1, 1.3);
  const az = lerp(-0.62 + 0.012 * s, END_ON.az, down), el = lerp(lerp(0.26, 0.42, rise), END_ON.el, down);
  return orbitCam({ az, el, fov: lerp(30, END_ON.fov, down), framing: lerp(7.2, END_ON.framing, down), target: [0.15, 0.55 * (1 - down), 0] }); };

const SFX: Sfx[] = [
  { at: t.electric, kind: 'whoosh', volume: 0.16 },
  { at: t.sideways, kind: 'pop', volume: 0.3 },
  { at: t.payoff + 0.3, kind: 'chime', volume: 0.3 },
];

/** a readout in the stage's top corners: small-caps name, then the value */
const Readout: React.FC<{ side: 'left' | 'right'; name: string; color: string; opacity: number; children: React.ReactNode }> = ({ side, name, color, opacity, children }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontFamily: FONT, fontSize: 58, fontWeight: 800, letterSpacing: -1.5, color, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const ek = eK(s), bk = bK(s);
  const peakOn = enter(s, t.peaks, 0.4) * exit(s, t.endon, 0.4);
  const ePeak: V3 = [PEAK, AMP, 0], bPeak: V3 = [PEAK, 0, AMP];
  const c = camAt(P, camFn, s);
  const at = (p: V3) => project(c, p);
  const [ex, ey] = at([PEAK, AMP + 0.38, 0]);
  const [bx, by] = at([PEAK, -0.32, AMP + 0.2]);
  const [tx, ty] = at([AX[1][0] + 0.3, -0.45, 0]);
  const travelOn = enter(s, t.electric, 0.4) * (1 - move(s, t.endon - 0.3, 0.5) + move(s, t.payoff + 0.6, 0.6));
  const away = 1 - move(s, t.endon - 0.3, 0.5) + move(s, t.payoff + 0.6, 0.6);
  const sizeOn = enter(s, t.size, 0.4) * exit(s, t.endon, 0.4);
  const payoff = enter(s, t.payoff, 0.6);
  const label = (x: number, y: number, text: string, color: string, o: number) =>
    <div style={{ position: 'absolute', left: x - 160, width: 320, top: y - 30, textAlign: 'center', fontFamily: FONT, fontSize: 48,
      fontWeight: 800, color, opacity: o, textShadow: '0 2px 16px rgba(3,6,16,0.9)' }}>{text}</div>;

  return <AbsoluteFill>
    <Halo x={540} y={835} r={560} color={C.amber} opacity={0.85 * payoff} />
    <Stage3D P={P} cam={camFn}>
      {/* the travel direction: the beam's axis, with a cone at its head */}
      <Tube path={AX} r={7} color={C.textSoft} opacity={enter(s, t.electric - 0.3, 0.4)} />
      <Surface grid={CONE} color={C.textSoft} opacity={enter(s, t.electric - 0.3, 0.4)} />
      {/* the electric field: blue, up and down */}
      {ek > 0.01 && <Surface grid={upTo(EG, ek)} color={C.blueL} opacity={0.82} />}
      {ek > 0.01 && <Tube path={upTo(EC, ek)} r={9} color={C.blueL} />}
      {/* the magnetic field: violet, sideways, drawn as c·B */}
      {bk > 0.01 && <Surface grid={upTo(BG, bk)} color={C.violetL} opacity={0.82} />}
      {bk > 0.01 && <Tube path={upTo(BC, bk)} r={9} color={C.violetL} />}
      {/* their peaks, lined up */}
      <Ball at={ePeak} r={26} color={C.amber} opacity={peakOn} />
      <Ball at={bPeak} r={26} color={C.amber} opacity={peakOn} />
      {peakOn > 0.01 && <Tube path={[ePeak, [PEAK, 0, 0], bPeak]} r={5} color={C.amber} opacity={peakOn} />}
    </Stage3D>
    {label(ex, ey, L.E, C.blueL, enter(s, t.electric + 0.6, 0.4) * away)}
    {label(bx, by, L.B, C.violetL, enter(s, t.sideways + 0.6, 0.4) * away)}
    {label(tx, ty, L.travel, C.textSoft, travelOn)}
    <Readout side="left" name={L.eName} color={C.blueL} opacity={sizeOn}>{L.eVal}</Readout>
    <Readout side="right" name={L.bName} color={C.violetL} opacity={sizeOn * enter(s, t.micro, 0.3)}>{L.bVal}</Readout>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', fontFamily: FONT, fontSize: 52, fontWeight: 800,
      color: C.amber, opacity: sizeOn * enter(s, t.divide, 0.3) }}>{L.c} →</div>
  </AbsoluteFill>; };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
