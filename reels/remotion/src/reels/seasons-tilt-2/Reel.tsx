// seasons-tilt-2: "Earth is closest to the Sun in January", in the middle of northern winter. A 3D topic: orbit camera.
// Cold open: line 1 plays over the orbit with June's and December's Earths, axes tilted the same way (the payoff
// picture); then the reel asks what makes July warm, and answers with the tilt: the noon Sun's height, the spread of the
// light, the length of the day. Every position, colour and number comes from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, Halo, SERIF, Solid, Stage3D, Surface, TeachShell, Tube, beats, blendCam, camAt, coldOpen, enter, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 150);             // only the unit matters here: px sizes → world units
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type Earth = { at: V3; km: number; grid: V3[][]; colors: string[][]; axis: [V3, V3] };
type Side = { grid: V3[][]; colors: string[][]; pole: V3; london: V3; normal: V3 };
const EA = D.earths as unknown as Record<string, Earth>;
const SIDE = D.side as unknown as Side[];
const BEAM = D.beams as unknown as Record<'jun' | 'dec', { patch: [number, number]; poly: Pt[] }>;
const L = D.labels;
const RS = D.RS;

const t = {
  dist: B.line('dist'), july: B.word('dist', 'july'), ask: B.line('ask'), tilt: B.line('tilt'), same: B.line('same'),
  june: B.line('june'), high: B.line('high'), sixty: B.word('high', 'sixty-two'), dec: B.line('dec'), away: B.word('dec', 'away'),
  fifteen: B.word('dec', 'fifteen'), spread: B.line('spread'), three: B.word('spread', 'three'), days: B.line('days'),
  under: B.word('days', 'under'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
// the cold open: the payoff picture (the orbit, June and December, the same tilt) under line 1, then the rewind
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.0);

// ---- the camera: the orbit seen from the side of the tilt, or the side view of one big Earth (and the flat diagrams)
const ORBIT = (s: number) => orbitCam({ az: 1.57 + 0.12 * Math.sin(0.15 * s), el: 0.6, fov: 30, framing: 7.6, target: [0, 0.8, 0] });
const SIDEV = orbitCam({ az: 0, el: 0, fov: 30, framing: 7.4, target: [0.3, 0.85, 0] });
const sideW = (s: number) => move(s, t.tilt - 0.35, 1.0) - move(s, t.same - 0.35, 1.0) + move(s, t.june - 0.35, 1.0) - move(s, t.payoff - 0.35, 1.0);
const camFn = (s: number): Cam => blendCam(ORBIT(s), SIDEV, sideW(s));

const lerpGrid = (a: V3[][], b: V3[][], k: number): V3[][] =>
  a.map((row, i) => row.map((p, j) => [lerp(p[0], b[i][j][0], k), lerp(p[1], b[i][j][1], k), lerp(p[2], b[i][j][2], k)] as V3));
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const scale3 = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

const SFX: Sfx[] = [
  { at: t.tilt, kind: 'whoosh', volume: 0.16 }, { at: t.sixty, kind: 'pop', volume: 0.25 }, { at: t.away, kind: 'whoosh', volume: 0.16 },
  { at: t.fifteen, kind: 'pop', volume: 0.25 }, { at: t.three, kind: 'tick', volume: 0.25 }, { at: t.payoff, kind: 'chime', volume: 0.28 },
];

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const cam = camAt(P, camFn, s); const pr = (p: V3) => project(cam, p);
  const sw = sideW(s);
  // ---- what is on screen
  const orbitOn = 1 - sw;
  const distOn = enter(s, t.dist, 0.4) * (1 - enter(s, t.tilt, 0.4));
  const fourOn = enter(s, t.same + 0.3, 0.5) * (1 - enter(s, t.june, 0.4));
  const payOn = s < t.dist ? 1 : enter(s, t.payoff, 0.6);
  const bigOn = (enter(s, t.tilt, 0.5) * (1 - enter(s, t.same, 0.4)) + enter(s, t.june, 0.5)) * (1 - enter(s, t.spread, 0.4));
  const raysOn = enter(s, t.june, 0.5) * (1 - enter(s, t.spread, 0.4));
  const londonOn = enter(s, t.high, 0.4) * (1 - enter(s, t.spread, 0.4));
  const spreadOn = enter(s, t.spread, 0.5) * (1 - enter(s, t.days, 0.4));
  const daysOn = enter(s, t.days, 0.5) * (1 - enter(s, t.payoff, 0.4));
  // the axis swings from leaning toward the Sun (June) to leaning away (December)
  const swing = move(s, t.away - 0.3, 1.4) * (SIDE.length - 1);
  const i0 = Math.min(SIDE.length - 2, Math.floor(swing)), kk = swing - i0, sA = SIDE[i0], sB = SIDE[i0 + 1];
  const earthGrid = lerpGrid(sA.grid, sB.grid, kk), earthCol = (kk < 0.5 ? sA : sB).colors;
  const pole = lerp3(sA.pole, sB.pole, kk), london = lerp3(sA.london, sB.london, kk), nrm = lerp3(sA.normal, sB.normal, kk);
  const tangent: V3 = [-nrm[1], nrm[0], 0];
  // orbit Earths shown: Jan and Jul for the distances; Mar, Jun, Sep, Dec for "same way"; Jun and Dec at the payoff
  const showEarth = (k: string) => k === 'jan' || k === 'jul' ? distOn : k === 'jun' || k === 'dec' ? Math.max(fourOn, payOn) : fourOn;
  const labelAt = (p: V3, dy = 0, dx = 0) => { const [x, y] = pr(p); return { left: x - 230 + dx, width: 460, top: y + dy }; };
  const ground = -1.4;
  const bar = (frac: number, y: number): Pt[] => [[-3, y], [-3 + 6 * frac, y], [-3 + 6 * frac, y + 0.55], [-3, y + 0.55]];
  const dayK = move(s, t.days + 0.3, 1.0), dayK2 = move(s, t.under - 0.2, 0.8);
  const dec = EA.dec; const [hx, hy] = pr(dec.at);

  return (
    <AbsoluteFill>
      <Halo x={540} y={pr([0, 0, 0])[1]} r={230} color={C.amber} opacity={0.9 * orbitOn} />
      <Halo x={hx} y={hy} r={200} color={C.violetL} opacity={0.8 * enter(s, t.payoff + 0.4, 0.6) * orbitOn} />
      <Stage3D P={P} cam={camFn}>
        {/* the orbit view */}
        {orbitOn > 0.01 && <>
          <Ball at={[0, 0, 0]} r={62} color={C.amber} glow opacity={orbitOn} />
          <Tube path={D.orbit as V3[]} r={5} color={C.muted} opacity={orbitOn * 0.9} />
          {Object.entries(EA).map(([k, e]) => { const op = orbitOn * showEarth(k); return op > 0.01 && <React.Fragment key={k}>
            <Surface grid={e.grid} colors={e.colors} opacity={op} />
            <Tube path={e.axis} r={6} color={C.text} opacity={op} />
          </React.Fragment>; })}
        </>}
        {/* the side view: one big Earth, its axis, the Sun's rays from the left, London at noon */}
        {bigOn * sw > 0.01 && <>
          <Surface grid={earthGrid} colors={earthCol} opacity={Math.min(1, bigOn * sw)} />
          <Tube path={[scale3(pole, -RS * 1.35), scale3(pole, RS * 1.35)]} r={9} color={C.text} opacity={Math.min(1, bigOn * sw)} />
          <Tube path={[[0, -RS * 1.35, 0], [0, RS * 1.35, 0]]} r={4} color={C.muted} opacity={Math.min(1, bigOn * sw) * enter(s, t.tilt + 0.4, 0.4) * (1 - enter(s, t.june, 0.4))} />
        </>}
        {raysOn * sw > 0.01 && [-1.3, 0, 1.3].map(y => <Arrow3D key={y} from={[-5.6, y]} to={[-RS - 0.5, y]} color={C.amber} width={26} depth={14}
          opacity={Math.min(1, raysOn * sw) * 0.8} />)}
        {londonOn * sw > 0.01 && <>
          <Ball at={scale3(london, 1.02)} r={22} color={C.amber} opacity={Math.min(1, londonOn * sw)} />
          <Tube path={[lerp3(london, [london[0] + 1.3 * tangent[0], london[1] + 1.3 * tangent[1], 0], 1), lerp3(london, [london[0] - 1.3 * tangent[0], london[1] - 1.3 * tangent[1], 0], 1)]}
            r={6} color={C.violetL} opacity={Math.min(1, londonOn * sw)} />
          <Arrow3D from={[london[0] - 2.6, london[1]]} to={[london[0] - 0.12, london[1]]} color={C.amber} width={30} depth={16} opacity={Math.min(1, londonOn * sw)} />
        </>}
        {/* the spread: one beam each, the same width, on flat ground */}
        {spreadOn * sw > 0.01 && <>
          <Solid pts={[[-3.6, ground], [3.6, ground], [3.6, ground - 0.5], [-3.6, ground - 0.5]]} color={C.violet} depth={40} opacity={Math.min(1, spreadOn * sw)} />
          {(['jun', 'dec'] as const).map(k => <React.Fragment key={k}>
            <Solid pts={BEAM[k].poly.map(([x, y]) => [x, y + ground] as Pt)} color={k === 'jun' ? C.amber : C.blueL} depth={12} opacity={Math.min(1, spreadOn * sw) * (k === 'jun' ? 0.55 : 0.8)} />
            <Solid pts={[[BEAM[k].patch[0], ground + 0.02], [BEAM[k].patch[1], ground + 0.02], [BEAM[k].patch[1], ground + 0.14], [BEAM[k].patch[0], ground + 0.14]]}
              color={k === 'jun' ? C.amber : C.blueL} depth={44} opacity={Math.min(1, spreadOn * sw) * (k === 'dec' ? enter(s, t.three - 0.6, 0.4) : 1)} />
          </React.Fragment>)}
        </>}
        {/* the days: the share of 24 hours in daylight */}
        {daysOn * sw > 0.01 && <>
          <Solid pts={bar(1, 0.5)} color={C.line} depth={20} opacity={Math.min(1, daysOn * sw)} />
          <Solid pts={bar(1, -1.2)} color={C.line} depth={20} opacity={Math.min(1, daysOn * sw)} />
          <Solid pts={bar(Math.max(0.02, L.dayFrac[0] * dayK), 0.5)} color={C.amber} depth={40} opacity={Math.min(1, daysOn * sw)} />
          <Solid pts={bar(Math.max(0.02, L.dayFrac[1] * dayK2), -1.2)} color={C.blueL} depth={40} opacity={Math.min(1, daysOn * sw) * enter(s, t.under - 0.3, 0.3)} />
        </>}
      </Stage3D>
      <div style={{ position: 'absolute', inset: 0, fontFamily: FONT, fontWeight: 800, textAlign: 'center', textShadow: '0 2px 16px rgba(3,6,16,0.95)' }}>
        {/* distances */}
        <div style={{ position: 'absolute', ...labelAt(EA.jan.at, 50), fontSize: 40, color: C.amber, opacity: distOn * orbitOn }}>
          {L.janName}<div style={{ fontSize: 34, color: C.text }}>{L.jan}</div></div>
        <div style={{ position: 'absolute', ...labelAt(EA.jul.at, 50), fontSize: 40, color: C.blueL, opacity: distOn * orbitOn * enter(s, t.july, 0.3) }}>
          {L.julName}<div style={{ fontSize: 34, color: C.text }}>{L.jul}</div></div>
        {/* June / December at the payoff and on "same way" */}
        <div style={{ position: 'absolute', ...labelAt(EA.jun.at, 60), fontSize: 40, color: C.amber, opacity: Math.max(fourOn, payOn) * orbitOn }}>{L.junName}</div>
        <div style={{ position: 'absolute', ...labelAt(EA.dec.at, 60), fontSize: 40, color: C.violetL, opacity: Math.max(fourOn, payOn) * orbitOn }}>{L.decName}</div>
        {/* the tilt */}
        <div style={{ position: 'absolute', ...labelAt([-0.45, RS * 1.3, 0], -70), fontSize: 54, color: C.amber,
          opacity: sw * enter(s, t.tilt + 0.5, 0.4) * (1 - enter(s, t.same, 0.3)) }}>{D.labels.tilt}</div>
        {/* June / December names in the side view */}
        <div style={{ position: 'absolute', left: 70, top: 1150, fontFamily: SERIF, fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: C.muted,
          textAlign: 'left', opacity: sw * raysOn }}>noon sun</div>
        <div style={{ position: 'absolute', left: 70, top: 1186, fontSize: 52, color: s < t.away ? C.amber : C.violetL, textAlign: 'left', opacity: sw * raysOn }}>
          {s < t.away ? L.junName : L.decName}</div>
        {/* the noon Sun's height at London */}
        <div style={{ position: 'absolute', ...labelAt(london, 30, 170), fontSize: 30, color: C.textSoft, opacity: sw * londonOn }}>{L.london}</div>
        <div style={{ position: 'absolute', ...labelAt(london, 64, 170), fontSize: 64, color: C.amber,
          opacity: sw * londonOn * (s < t.away ? enter(s, t.sixty, 0.3) : enter(s, t.fifteen, 0.3)) }}>{s < t.away ? L.altJun : L.altDec}</div>
        {/* the spread */}
        <div style={{ position: 'absolute', ...labelAt([(BEAM.jun.patch[0] + BEAM.jun.patch[1]) / 2, ground - 0.5, 0], 14), fontSize: 46, color: C.amber, opacity: sw * spreadOn }}>
          {L.junName} · {L.one}</div>
        <div style={{ position: 'absolute', ...labelAt([(BEAM.dec.patch[0] + BEAM.dec.patch[1]) / 2, ground - 0.5, 0], 14), fontSize: 46, color: C.blueL,
          opacity: sw * spreadOn * enter(s, t.three, 0.3) }}>{L.decName} · {L.spread}</div>
        {/* the days */}
        <div style={{ position: 'absolute', ...labelAt([0, 1.05, 0], -78), fontSize: 46, color: C.amber, opacity: sw * daysOn }}>{L.junName} · {L.dayJun}</div>
        <div style={{ position: 'absolute', ...labelAt([0, -0.65, 0], -78), fontSize: 46, color: C.blueL, opacity: sw * daysOn * enter(s, t.under - 0.2, 0.3) }}>
          {L.decName} · {L.dayDec}</div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
