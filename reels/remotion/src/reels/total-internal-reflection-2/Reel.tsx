// total-internal-reflection-2: clear glass that won't let light out. Starts on the trapped beam, then works back to the
// one angle that explains it. Angles, brightness and positions come from data.json (Snell + Fresnel, compute.py).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, GlowDefs, Halo, SERIF, Solid, Stage3D, TeachShell, beats, coldOpen, enter, lerp, move, plane, useMoment } from '../../kit';
import type { Sfx, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 925, 372);             // the half disc: flat face at y 925, its curved side down to y 1297
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;
const t = { straight: B.line('straight'), tilt: B.line('tilt'), forty: B.line('forty'), edge: B.line('edge'), skims: B.word('edge', 'skims'), past: B.line('past'),
  back: B.line('back'), payoff: B.line('payoff') };
export const REVEAL_AT = t.payoff;
export const MOMENT = { at: t.payoff + 1.4, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 1.4)) };
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.9);

const Q = D.stops, L = D.labels;
const rad = (d: number) => (d * Math.PI) / 180;
/** the beam's angle inside the glass, moved from stop to stop by the voice */
const angle = (s: number) => {
  const go = (at: number, dur: number) => move(s, at, dur);
  let a = lerp(Q.straight, Q.tilt, go(t.tilt, 1)); a = lerp(a, Q.forty, go(t.forty, 0.9)); a = lerp(a, Q.edge, go(t.edge, Math.max(0.5, t.skims - t.edge)));
  return lerp(a, Q.past, go(t.past + 0.1, 1)); };
const look = (deg: number) => { const u = Math.min(D.table.length - 1.001, deg / D.step), i = Math.floor(u), a = D.table[i], b = D.table[i + 1];
  if (a[0] < 0) return { out: null as number | null, R: 1 };
  return { out: b[0] < 0 ? 90 : lerp(a[0], b[0], u - i) as number | null, R: b[0] < 0 ? a[1] : lerp(a[1], b[1], u - i) }; };
const BEAM = 26, Z = 0.12;                  // beam width px; the beam is drawn in front of the glass
const OUT_LEN = 1.0;
const ray = (a: Pt, b: Pt): Pt[] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = BEAM / 2 / P.unit, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w;
  return [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]; };
/** the same beam with its ends cut flush with horizontal surfaces (at height ya where it starts, yb where it ends; null = square) */
const flush = (a: Pt, b: Pt, ya: number | null, yb: number | null): Pt[] => {
  const dx = b[0] - a[0], dy = b[1] - a[1]; const cut = (v: Pt, y: number | null): Pt => (y === null || Math.abs(dy) < 1e-6 ? v : [v[0] + ((y - v[1]) * dx) / dy, y]);
  const [p, q, r, u] = ray(a, b); return [cut(p, ya), cut(q, yb), cut(r, yb), cut(u, ya)]; };
const PIPE = D.pipe;
const wedge = (r: number, a0: number, a1: number) => { const p: string[] = [`${P.cx},${P.cy}`]; for (let k = 0; k <= 24; k++) { const a = rad(a0 + ((a1 - a0) * k) / 24); p.push(`${P.x(r * Math.sin(a))},${P.y(r * Math.cos(a))}`); } return p.join(' '); };

const Readout: React.FC<{ side: 'left' | 'right'; name: string; children: React.ReactNode; color: string; opacity?: number }> = ({ side, name, children, color, opacity = 1 }) =>
  <div style={{ position: 'absolute', top: 548, [side]: 70, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 62, fontWeight: 800, letterSpacing: -1.5, color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{children}</div></div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps; const flat = 1 - useMoment(MOMENT, END_AT);
  const pipe = s >= t.payoff, on = pipe ? enter(s, t.payoff, 0.35) : 1;
  const deg = angle(s), { out, R } = look(deg);
  const start: Pt = [-Math.sin(rad(deg)), -Math.cos(rad(deg))];
  const up = enter(s, t.straight + 0.2, 0.5), through = enter(s, t.straight + 0.6, 0.5);
  const inEnd: Pt = [start[0] * (1 - up), start[1] * (1 - up)];
  const outK = out === null ? 0 : through;
  const outEnd: Pt = out === null ? [0, 0] : [Math.sin(rad(out)) * OUT_LEN * outK, Math.cos(rad(out)) * OUT_LEN * outK];
  const backEnd: Pt = [Math.sin(rad(deg)) * through, -Math.cos(rad(deg)) * through];
  const total = out === null, lit = enter(s, t.back, 0.4);
  const lift = BEAM / 2 / P.unit;           // the skimming beam rests on the surface instead of sinking into it
  const angles = enter(s, t.tilt + 0.2, 0.4);
  const shown = Math.round(deg * 10) / 10;
  const pts = PIPE.pts as Pt[];
  const slab: Pt[] = [[-PIPE.w, -PIPE.h], [PIPE.w, -PIPE.h], [PIPE.w, PIPE.h], [-PIPE.w, PIPE.h]];
  return (
    <AbsoluteFill>
      <Halo x={540} y={925} r={560} color={C.amber} opacity={pipe ? 0.7 * on * flat : 0} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {!pipe && <>
          <Solid pts={[...(D.half as Pt[])].reverse()} color={C.blue} depth={60} opacity={0.62} />
          {up > 0.02 && <Solid pts={flush(start, inEnd, null, up > 0.995 ? 0 : null)} color={C.amber} depth={18} bevel={4} z={Z} />}
          {outK > 0.02 && <Solid pts={ray([0, 0], outEnd).map(([x, y]) => [x, Math.max(0, y + (out! > 80 ? (lift * (out! - 80)) / 10 : 0))] as Pt)} color={C.amber} depth={18} bevel={4} z={Z} opacity={Math.max(0.5, 1 - R)} />}
          {through > 0.02 && <Solid pts={flush([0, 0], backEnd, 0, null)} color={C.amber} depth={18} bevel={4} z={Z} opacity={total ? 0.999 : Math.min(0.8, R)} />}
        </>}
        {pipe && <>
          <Solid pts={slab} color={C.blue} depth={150} opacity={0.6 * on} />
          {pts.slice(1).map((q, i) => <Solid key={i} pts={flush(pts[i], q, pts[i][1], q[1])} color={C.amber} depth={18} bevel={3} z={Z * 2} />)}
        </>}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {!pipe && <>
          <line x1={P.cx} y1={P.y(total ? lerp(0.98, 0.27, lit) : 0.98)} x2={P.cx} y2={P.y(-0.95)} stroke={C.text} strokeWidth={4} strokeDasharray="6 16" opacity={0.6 * angles} />
          <polygon points={wedge(0.46, 180, 180 + deg)} fill={C.violetL} opacity={0.55 * angles} />
          {out !== null && <polygon points={wedge(0.46, 0, out)} fill={C.text} opacity={0.35 * angles} />}
          <line x1={P.x(-1)} y1={P.y(0)} x2={P.x(1)} y2={P.y(0)} stroke={C.blueL} strokeWidth={6} />
        </>}
        <clipPath id="slab"><rect x={0} y={P.y(PIPE.h)} width={1080} height={2 * PIPE.h * P.unit} /></clipPath>
        {pipe && <g opacity={on}>
          <polyline points={pts.map(([x, y]) => `${P.x(x)},${P.y(y)}`).join(' ')} fill="none" stroke={C.amber} strokeWidth={10} strokeLinejoin="round" filter="url(#glow)" clipPath="url(#slab)" opacity={0.5} />
          {pts.slice(2, 4).map(([x, y], i) => { const d = i ? -1 : 1; return <g key={i}>
            <line x1={P.x(x)} y1={P.y(y)} x2={P.x(x)} y2={P.y(y + d * 0.62)} stroke={C.text} strokeWidth={4} strokeDasharray="6 14" />
            <text x={P.x(x) - 58} y={P.y(y + d * 0.44) + 16} textAnchor="middle" fontSize={50} fontWeight={800} fill={C.text} style={{ fontFamily: 'Geist, sans-serif' }}>{L.pipe}</text></g>; })}
        </g>}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        {!pipe && <>
          <Readout side="left" name={L.inside} color={C.violetL} opacity={angles}>{shown.toFixed(1)}°</Readout>
          <Readout side="right" name={L.outside} color={out === null ? C.red : C.text} opacity={angles}>{out === null ? L.none : `${out.toFixed(1)}°`}</Readout>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 740, textAlign: 'center', fontSize: 60, fontWeight: 800, color: C.amber, opacity: total ? lit : 0 }}>{L.all}</div>
        </>}
        {pipe && <div style={{ position: 'absolute', left: 70, right: 70, top: 1212, display: 'flex', justifyContent: 'space-between', fontSize: 42, fontWeight: 700, color: C.textSoft, opacity: on }}>
          <span>{L.air}</span><span style={{ color: C.violetL }}>{L.crit}</span></div>}
      </div>
    </AbsoluteFill>); };

const SFX: Sfx[] = [{ at: t.straight + 0.2, kind: 'whoosh', volume: 0.2 }, { at: t.skims, kind: 'tick', volume: 0.3 }, { at: t.back, kind: 'pop', volume: 0.3 }, { at: t.payoff, kind: 'chime', volume: 0.25 }];
export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN} sfx={SFX}>
    <Scene />
  </TeachShell>;
