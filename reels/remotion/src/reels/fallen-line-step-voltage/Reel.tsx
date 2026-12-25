// fallen-line-step-voltage: "This ground can shock you". A live wire lands, the ground's voltage rises round it (drawn as
// height), and a walker's step spans 227 V. A 3D topic: an orbit camera, no MOMENT.
// Every height, foot, voltage and label comes from data.json (compute.py); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, GlowDefs, SERIF, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 110);             // only the unit matters: px sizes → metres
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  lands: B.line('lands'), wire: B.word('lands', 'wire'), step: B.line('step'), stepEnd: B.lineEnd('step'), gap: B.line('gap'),
  why: B.line('why'), drops: B.word('why', 'drops'), feet: B.line('feet'), that: B.word('feet', 'that'), legs: B.line('legs'),
  up: B.word('legs', 'up'), together: B.line('together'), almost: B.word('together', 'almost'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, B.lineEnd('payoff') - 0.1);

const LAND = t.wire + 0.1;                                   // the wire touches down on "wire"
const FALL0 = LAND - D.fallT;                                // real-time fall
const FLAT = '#27479a';
const NEAR_COL = C.amber, FAR_COL = C.blueL;
const GRID = D.grid as V3[][]; const COLORS = D.colors;
const WALK = D.walk as unknown as { A: V3; B: V3; kA: V3; kB: V3; hip: V3; la: string; lb: string; gap: string }[];

const rise = (s: number) => move(s, LAND, 0.9);
// the step: out on "One big step", back on "Feet together", out again on the payoff
const stepK = (s: number) => move(s, t.step + 0.1, 0.8) - move(s, t.together, 0.7) + move(s, t.payoff, 0.7);
const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map(i =>
  Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');

/** the walker at step q on ground raised by k: the body moves up with its feet */
const walker = (q: number, k: number) => {
  const x = Math.max(0, Math.min(1, q)) * (WALK.length - 1), i = Math.min(WALK.length - 2, Math.floor(x)), f = x - i, a = WALK[i], b = WALK[i + 1];
  const L = (n: 'A' | 'B' | 'kA' | 'kB' | 'hip') => a[n].map((v, j) => lerp(v, b[n][j], f)) as V3;
  const p = { A: L('A'), B: L('B'), kA: L('kA'), kB: L('kB'), hip: L('hip') };
  const drop = (v: V3, by: number): V3 => [v[0], v[1] - by, v[2]];
  const da = p.A[1] * (1 - k), db = p.B[1] * (1 - k), dm = (da + db) / 2;
  return { A: drop(p.A, da), B: drop(p.B, db), kA: drop(p.kA, (da + dm) / 2), kB: drop(p.kB, (db + dm) / 2), hip: drop(p.hip, dm),
    lab: x > WALK.length - 1.5 ? WALK[WALK.length - 1] : WALK[Math.round(x)] }; };

const close = (s: number) => move(s, t.step - 0.2, 1.0) - move(s, t.why - 0.1, 1.0) + move(s, t.feet - 0.2, 0.9) - move(s, t.payoff + 0.2, 1.3);
const camFn = (s: number): Cam => {
  const c = close(s);
  return orbitCam({ az: lerp(-0.1 + 0.012 * s, 0.1 + 0.004 * s, c), el: lerp(0.44, 0.24, c), fov: 32, framing: lerp(8.7, 4.4, c),
    target: [lerp(0.45, 2.8, c), lerp(0.95, 1.85, c), 0] }); };

/** a point a fraction k of the way along a run of points */
const along = (pts: V3[], k: number): V3 => {
  const d = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2])); let L = k * d.reduce((a, b) => a + b, 0);
  for (let i = 0; i < d.length; i++) { if (L <= d[i]) return [0, 1, 2].map(j => lerp(pts[i][j], pts[i + 1][j], L / d[i])) as V3; L -= d[i]; }
  return pts[pts.length - 1]; };

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const k = rise(s), q = stepK(s), w = walker(q, k), cz = close(s);
  const grid = GRID.map(r => r.map(([x, y, z]) => [x, y * k, z] as V3));
  const colors = COLORS.map(r => { const c = mix(FLAT, r[0], k); return r.map(() => c); });
  // the wire: falling, then resting on the contact point
  const ft = Math.max(0, s - FALL0) * D.fallHz; const fi = Math.min(D.fall.length - 1, Math.floor(ft));
  const high = s >= LAND ? 0 : lerp(D.fall[fi], D.fall[Math.min(D.fall.length - 1, fi + 1)], ft - Math.floor(ft));
  const wire = (D.wire as V3[]).map(([x, y, z], i) => [x, y + D.lift[i] * (high + D.top * k) + 0.05, z] as V3);
  // the current in the soil ("why"), and through the legs ("legs" and the payoff)
  const soil = enter(s, t.why, 0.3) * (1 - enter(s, t.feet, 0.3));
  const leg = enter(s, t.up - 0.2, 0.3) * (1 - enter(s, t.together, 0.25)) + enter(s, t.payoff + 0.7, 0.3);
  const loop: V3[] = [w.A, w.kA, w.hip, w.kB, w.B];
  const chest: V3 = [w.hip[0], w.hip[1] + 0.56, 0]; const neck: V3 = [w.hip[0], w.hip[1] + 0.5, 0];
  const arm = 0.16 + 0.12 * q;
  const c = camAt(P, camFn, s);
  const at = (p: V3) => project(c, p);
  const feetOn = enter(s, t.feet, 0.3), farOn = enter(s, t.that, 0.3);
  const tags = cz > 0.6 ? 1 : 0;
  const [ax, ay] = at(w.A), [bx, by] = at(w.B);
  const gapOn = enter(s, t.gap - 0.1, 0.3) * (1 - enter(s, t.why, 0.3)) + enter(s, t.feet + 0.1, 0.3);
  const none = s > t.almost - 0.2 && s < t.payoff;
  const ringOn = enter(s, t.drops - 0.2, 0.5) * (1 - 0.5 * cz);
  return (
    <AbsoluteFill>
      {/* close up, the ground runs past the stage: fade it out above the captions */}
      <AbsoluteFill style={{ maskImage: `linear-gradient(to bottom, #000 1150px, rgba(0,0,0,${1 - cz}) 1325px)` }}>
      <Stage3D P={P} cam={camFn}>
        <Surface grid={grid} colors={colors} />
        {D.rings.map((r, i) => <Tube key={i} path={(r.path as V3[]).map(([x, y, z]) => [x, y * k + 0.015, z] as V3)} r={2.2} color={C.text} opacity={0.75 * ringOn} />)}
        <Tube path={wire} r={8} color="#d7deee" opacity={s < FALL0 ? 0 : 1} />
        {s >= LAND && <Ball at={[0, D.top * k + 0.06, 0]} r={17} color="#fff3cf" glow />}
        {/* the current spreading through the soil: evenly spaced in time, so it crowds near the wire and thins out */}
        {soil > 0 && Array.from({ length: 16 }, (_, a) => Array.from({ length: 5 }, (_, j) => {
          const n = Math.round((((s - t.why) * 0.16 + j / 5 + (a % 2) * 0.1) % 1) * (D.flow.length - 1)); const r = D.flow[n], th = 2 * Math.PI * a / 16;
          return <Ball key={`${a}-${j}`} at={[r * Math.cos(th), D.flowY[n] * k + 0.05, r * Math.sin(th)]} r={8} color={C.text} opacity={soil} glow />; }))}
        {/* the walker */}
        <Tube path={[w.hip, w.kA, w.A]} r={8} color={C.text} />
        <Tube path={[w.hip, w.kB, w.B]} r={8} color={C.text} />
        <Tube path={[w.hip, neck]} r={13} color={C.text} />
        <Tube path={[neck, [neck[0] - arm, neck[1] - 0.24, 0.14], [neck[0] - arm + 0.1, neck[1] - 0.46, 0.17]]} r={6} color={C.text} />
        <Tube path={[neck, [neck[0] + arm, neck[1] - 0.24, -0.14], [neck[0] + arm + 0.12, neck[1] - 0.44, -0.17]]} r={6} color={C.text} />
        <Ball at={[chest[0], chest[1] + 0.13, 0]} r={16} color={C.text} />
        <Ball at={w.hip} r={13} color={C.text} />
        <Ball at={neck} r={13} color={C.text} />
        <Ball at={[neck[0] - arm + 0.1, neck[1] - 0.46, 0.17]} r={7} color={C.text} />
        <Ball at={[neck[0] + arm + 0.12, neck[1] - 0.44, -0.17]} r={7} color={C.text} />
        <Ball at={w.A} r={11} color={NEAR_COL} />
        <Ball at={w.B} r={11} color={FAR_COL} />
        {leg > 0 && Array.from({ length: 7 }, (_, j) => <Ball key={j} at={along(loop, ((s * 0.45 + j / 7) % 1))} r={10.5} color={C.amber} opacity={leg} glow />)}
      </Stage3D>
      </AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        {/* the drop between the feet: across from the near foot, down to the far one */}
        {gapOn > 0 && q > 0.95 && <g opacity={gapOn * tags} filter="url(#glowSoft)">
          <line x1={ax} y1={ay} x2={bx} y2={ay} stroke={C.text} strokeWidth={4} strokeDasharray="4 12" strokeLinecap="round" />
          <line x1={bx} y1={ay} x2={bx} y2={by - 12} stroke={C.amber} strokeWidth={9} strokeLinecap="round" /></g>}
        {/* each foot's own voltage */}
        <text x={ax - 34} y={ay + 62} textAnchor="end" fill={NEAR_COL} fontSize={54} fontWeight={800} opacity={feetOn * tags} stroke={C.bg} strokeWidth={9} paintOrder="stroke" style={{ fontFamily: FONT }}>{w.lab.la}</text>
        <text x={bx + 34} y={by + 62} textAnchor="start" fill={FAR_COL} fontSize={54} fontWeight={800} opacity={farOn * tags} stroke={C.bg} strokeWidth={9} paintOrder="stroke" style={{ fontFamily: FONT }}>{w.lab.lb}</text>
        {/* the rings of equal voltage, named on the near side */}
        {D.rings.slice(1).map((r, i) => { const [x, y] = at([-r.r * 0.45, (r.path[0][1]) * k, r.r * 0.893]);
          return <text key={i} x={x} y={y - 12} textAnchor="middle" fill={C.text} fontSize={34} fontWeight={800} stroke={C.bg} strokeWidth={8} paintOrder="stroke"
            opacity={ringOn * (1 - cz)} style={{ fontFamily: FONT }}>{r.v}</text>; })}
      </svg>
      <div style={{ position: 'absolute', top: 545, right: 70, textAlign: 'right', opacity: gapOn, textShadow: '0 2px 14px rgba(3,6,16,0.9)' }}>
        <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.textSoft }}>{D.labels.gapName}</div>
        <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -3, lineHeight: 1.05, color: C.amber }}>{none ? D.labels.none : w.lab.gap}</div>
        <div style={{ fontSize: 30, fontWeight: 600, color: C.textSoft, lineHeight: 1.35, opacity: cz * (none ? 1 : q < 0.95 ? 0 : 1) }}>
          {none ? D.labels.shuffle[0] : D.labels.setup}<br />{none ? D.labels.shuffle[1] : D.labels.soil}</div>
      </div>
      <div style={{ position: 'absolute', top: 552, right: 70, textAlign: 'right', fontFamily: SERIF, fontSize: 32, letterSpacing: 2, color: C.textSoft,
        opacity: soil }}>{D.labels.height}</div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: LAND, kind: 'whoosh', volume: 0.25 }, { at: t.step + 0.8, kind: 'tick' }, { at: t.gap, kind: 'pop' }, { at: t.payoff + 0.7, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
