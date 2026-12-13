// gabriels-horn-2: "You can't paint this horn", though three litres of paint fill it. Part 2 of "Infinity, drawn".
// A 3D topic: an orbit camera (keyframes solved in compute.py so the horn fills the stage), no MOMENT.
// Cold open: line 1 plays over the payoff picture (paint glowing inside, the skin lit violet), then the reel builds it.
// Every vertex, number and label comes from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, blendCam, camAt, coldOpen, enter, exit, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 120);              // only the unit matters: px sizes (tube radii) → horn units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type Piece = { skin: V3[][]; paint: V3[][]; cap: V3[][]; ring: V3[]; mid: V3; top: V3 };
const PIECES = D.pieces as unknown as Piece[];
const L = D.labels;
const NA = D.nAng;

const t = {
  curve: B.line('curve'), spin: B.line('spin'), spinEnd: B.lineEnd('spin'), mouth: B.line('mouth'), guess: B.line('guess'),
  endless: B.word('guess', 'endless'), cut: B.line('cut'), cutEnd: B.lineEnd('cut'), example: B.line('example'),
  next: B.word('example', 'next'), sum: B.line('sum'), together: B.word('sum', 'together'), three: B.word('sum', 'three'),
  outside: B.line('outside'), now: B.word('outside', 'now'), skin: B.line('skin'), skinEnd: B.lineEnd('skin'),
  forever: B.line('forever'), never: B.word('forever', 'never'), history: B.line('history'), coat: B.line('coat'),
  thin: B.line('thin'), payoff: B.line('payoff'), next2: B.line('next'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.2);

// ── the camera: keyframes from compute.py, blended on the voice's beats, with a slow drift ─────────────────────────
type View = { az: number; el: number; fov: number; framing: number; target: number[] };
const V = D.cams as unknown as Record<string, View>;
const cam = (n: string): Cam => { const v = V[n]; return orbitCam({ az: v.az, el: v.el, fov: v.fov, framing: v.framing, target: v.target as V3 }); };
const KEYS: [number, string, number][] = [            // [start, view, seconds to get there]
  [0, 'side', 0.01], [t.spin + 0.2, 'wide', 2.2], [t.mouth, 'mouth', 1.4], [t.guess + 0.3, 'tail', 2.0], [t.cut, 'wide', 1.4],
  [t.outside + 0.3, 'skin', 1.6], [t.coat, 'tail', 1.8], [t.payoff - 0.2, 'wide', 1.6],
];
const camFn = (s: number): Cam => {
  let c = cam(KEYS[0][1]);
  for (const [at, n, dur] of KEYS) if (s >= at) c = blendCam(c, cam(n), move(s, at, dur));
  const drift = 0.012 * (s - t.spin);
  return { ...c, az: c.az + (s > t.spin ? drift : 0) }; };

const mix = (a: string, b: string, k: number) => {
  const h = (x: string, i: number) => parseInt(x.slice(1 + 2 * i, 3 + 2 * i), 16);
  return '#' + [0, 1, 2].map(i => Math.round(h(a, i) + (h(b, i) - h(a, i)) * Math.min(1, Math.max(0, k))).toString(16).padStart(2, '0')).join(''); };
const cols = (g: V3[][], n: number) => g.map(row => row.slice(0, Math.max(2, n)));

// when each piece fills with paint, and when its skin lights up
const FILL = [t.example + 0.3, t.next, t.sum + 0.1, t.together, t.together + 0.3, t.together + 0.6];
const SKIN = [t.skin + 0.2, t.skin + 0.7, t.skin + 1.2, t.skin + 1.7, t.forever + 0.2, t.forever + 0.6];

/** a readout in the stage's top corners: small-caps name, then the value */
const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; opacity: number }> = ({ side, name, children, opacity }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity, maxWidth: 470 }}>
    <div style={{ fontFamily: SERIF, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontFamily: FONT, fontSize: 54, fontWeight: 800, letterSpacing: -1.5, color: C.text, lineHeight: 1.1 }}>{children}</div>
  </div>;

const Pin: React.FC<{ at: [number, number]; color: string; size?: number; opacity: number; children: React.ReactNode }> = ({ at, color, size = 40, opacity, children }) =>
  <div style={{ position: 'absolute', left: Math.min(860, Math.max(220, at[0])) - 200, width: 400, top: at[1] - size * 1.3, textAlign: 'center', fontFamily: FONT, fontSize: size,
    fontWeight: 800, color, opacity, textShadow: '0 2px 14px rgba(3,6,16,0.95)' }}>{children}</div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const c = camAt(P, camFn, s);
  // the curve, then the spin
  const curveK = move(s, t.curve + 0.2, 1.2);
  const curvePts = (D.curve as V3[]).slice(0, Math.max(2, Math.ceil(curveK * D.curve.length)));
  const sweep = move(s, t.spin + 0.2, 1.8);
  const nCol = 1 + Math.floor(sweep * (NA - 1));
  const skinOn = s >= t.spin + 0.2;
  const paintAny = s >= FILL[0];
  const outsideK = enter(s, t.outside + 0.2, 0.5);                 // the paint steps back when the skin is the subject
  const histDim = enter(s, t.history, 0.4) * (1 - enter(s, t.coat, 0.4));
  const payoff = enter(s, t.payoff, 0.6);
  // the cuts
  const ringOn = (k: number) => enter(s, t.cut + 0.35 * k, 0.3);
  // labels
  const mouthOn = enter(s, t.mouth + 0.3, 0.3) * exit(s, t.guess + 0.4, 0.3);
  const volOn = (k: number) => enter(s, FILL[k] + 0.2, 0.3) * exit(s, t.outside + 0.4, 0.3);
  const skinLab = (k: number) => enter(s, SKIN[k], 0.3) * exit(s, t.history, 0.3);
  const thinOn = enter(s, t.thin + 0.3, 0.35) * exit(s, t.payoff, 0.3);
  const tailTip: V3 = PIECES[PIECES.length - 1].top;
  const lab = (p: V3, up = 0.0): [number, number] => project(c, [p[0], p[1] + up, p[2]]);

  // readouts
  const insideOn = enter(s, t.guess + 0.2, 0.3) * (1 - 0.5 * histDim);
  const guessOn = s < t.sum + 0.6;
  const sumOn = enter(s, t.together + 0.2, 0.3);
  const outsideOn = enter(s, t.skin, 0.3) * (1 - 0.5 * histDim);
  const nLit = SKIN.filter(a => s >= a).length;

  return (
    <AbsoluteFill>
      <Halo x={540} y={980} r={560} color={C.amber} opacity={0.75 * payoff} />
      <Stage3D P={P} cam={camFn}>
        <Tube path={D.axis as V3[]} r={4} color={C.muted} opacity={0.6 * enter(s, t.curve, 0.4) * (1 - histDim * 0.7)} />
        {s < t.spinEnd + 0.4 && <Tube path={curvePts} r={9} color={C.blueL} opacity={enter(s, t.curve, 0.3) * exit(s, t.spinEnd + 0.4, 0.4)} />}
        {skinOn && PIECES.map((p, k) => {
          const lit = enter(s, SKIN[k], 0.4);
          const op = (paintAny ? 0.42 + 0.58 * outsideK * (1 - 0.5 * payoff) : 0.92) * (1 - 0.6 * histDim);   // the paint shows through at the payoff
          return <Surface key={'s' + k} grid={cols(p.skin, nCol)} color={mix(C.blueL, C.violetL, lit)} opacity={op} />; })}
        {PIECES.map((p, k) => k > 0 && ringOn(k) > 0 &&
          <Tube key={'r' + k} path={p.ring} r={6} color={C.text} opacity={ringOn(k) * (1 - 0.6 * histDim)} />)}
        {paintAny && <Surface grid={D.mouthCap as V3[][]} color={C.amber} opacity={(1 - 0.55 * outsideK) * (1 - 0.5 * histDim)} />}
        {PIECES.map((p, k) => { const on = enter(s, FILL[k], 0.45); if (on <= 0) return null;
          const op = on * (1 - 0.85 * outsideK + 0.85 * payoff * outsideK) * (1 - 0.5 * histDim);
          const lastFilled = k === FILL.filter(a => s >= a).length - 1;
          return <React.Fragment key={'p' + k}>
            <Surface grid={p.paint} color={C.amber} opacity={op} />
            {lastFilled && <Surface grid={p.cap} color={C.amber} opacity={op} />}
          </React.Fragment>; })}
        {mouthOn > 0 && <Tube path={D.mouthBar as V3[]} r={7} color={C.text} opacity={mouthOn} />}
      </Stage3D>
      {/* 2D labels pinned to the horn */}
      <Pin at={lab((D.mouthBar as V3[])[0], 0.18)} color={C.text} opacity={mouthOn}>{L.mouth}</Pin>
      {PIECES.slice(0, 3).map((p, k) => <Pin key={'v' + k} at={lab(p.top, 0.2)} color={C.amber} size={44 - 4 * k} opacity={volOn(k)}>{L.vol[k]}</Pin>)}
      {PIECES.slice(0, 3).map((p, k) => <Pin key={'k' + k} at={lab(p.top, 0.2)} color={C.violetL} size={34 - 2 * k} opacity={skinLab(k)}>{L.skin}</Pin>)}
      {/* the tail runs off into the distance: where it is a kilometre out is far past the frame, so say it beside the tip */}
      <div style={{ position: 'absolute', right: 70, top: Math.min(1230, Math.max(720, lab(tailTip)[1] + 60)), textAlign: 'right', fontFamily: FONT, fontSize: 40,
        fontWeight: 800, color: C.text, opacity: thinOn, textShadow: '0 2px 14px rgba(3,6,16,0.95)' }}>{L.thin} →</div>
      <Readout side="left" name="inside" opacity={insideOn}>
        {guessOn ? <span style={{ color: C.red, opacity: 1 - enter(s, t.sum + 0.2, 0.3) }}>{L.guess}</span> :
          <><span style={{ color: C.amber }}>{L.volTotal}</span>
            <div style={{ fontSize: 34, color: C.textSoft, opacity: sumOn }}>{L.volDec}</div></>}
      </Readout>
      <Readout side="right" name="outside" opacity={outsideOn}>
        {s < t.never ? <span style={{ color: C.violetL }}>&gt; {L.skinSum[Math.max(0, nLit - 1)]} cm²</span> :
          <span style={{ color: C.violetL, fontSize: 72 }}>{L.inf}</span>}
        {s >= t.coat && <div style={{ fontSize: 34, color: C.textSoft, opacity: enter(s, t.coat + 0.3, 0.3) }}>{L.coat}</div>}
      </Readout>
      {/* the history line: a name and a year, set like a caption in a book */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 880, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic',
        fontSize: 62, color: C.text, textShadow: '0 2px 20px rgba(3,6,16,0.9)', opacity: enter(s, t.history + 0.2, 0.4) * exit(s, t.coat, 0.3) }}>
        {L.torricelli}<div style={{ fontStyle: 'normal', fontSize: 52, color: C.amber }}>{L.year}</div></div>
    </AbsoluteFill>); };

const SFX: Sfx[] = [
  { at: t.spin + 0.2, kind: 'whoosh', volume: 0.16 },
  ...FILL.slice(0, 3).map(at => ({ at, kind: 'pop' as const, volume: 0.2 })),
  { at: t.together + 0.2, kind: 'chime', volume: 0.25 },
  ...SKIN.slice(0, 4).map(at => ({ at, kind: 'tick' as const, volume: 0.2 })),
];

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
