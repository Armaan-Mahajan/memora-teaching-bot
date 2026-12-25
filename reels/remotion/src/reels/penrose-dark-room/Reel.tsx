// penrose-dark-room: "One lamp can't light this mirrored room". A room whose two ends are half-ellipses; light crossing
// between the foci stays between them, so the four nooks outside the foci only ever get light from their own end.
// Every wall, ray, lamp position and lit part comes from data.json (compute.py traces them); every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, GlowDefs, Halo, Solid, Stage3D, TeachShell, Tube, beats, coldOpen, enter, lerp, move, plane, useMoment } from '../../kit';
import type { V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
type LampId = 'middle' | 'nook' | 'dome';
type PartId = keyof typeof D.parts;
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 936, 374);             // the room is 2.36 × 2 units: 883 × 748 px
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  on: B.line('guess') + 0.15, everywhere: B.word('guess', 'everywhere'), fail: B.line('fail'), four: B.word('fail', 'four'),
  ellipse: B.line('ellipse'), foci: B.word('ellipse', 'ellipse'), rule: B.line('rule'), back: B.word('rule', 'back'),
  trap: B.line('trap'), nook: B.line('nook'), goes: B.word('nook', 'middle'), dome: B.line('dome'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const MOMENT = { at: t.payoff + 1.5, dur: Math.min(2.8, END_AT - 0.3 - (t.payoff + 1.5)) };
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.1);

const LAMP_COL = '#fff3cf', WALL = '#cdd8ee', UNLIT = '#2b4b9b', DARK = '#0c1230', LITCOL = '#f0a818';
const PARTS = Object.keys(D.parts) as PartId[];
const NOOKS: PartId[] = ['LT', 'LB', 'RT', 'RB'];
const LAMPS: LampId[] = ['middle', 'nook', 'dome'];
const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map(i =>
  Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
const line = (pts: Pt[]) => 'M' + pts.map(([x, y]) => `${P.x(x).toFixed(1)},${P.y(y).toFixed(1)}`).join('L');

/** the first `len` plane units of a ray */
const upTo = (pts: Pt[], len: number): Pt[] => {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length && len > 0; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.min(1, len / d); out.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); len -= d; }
  return out; };

// when each lamp position is on, and how far its light has travelled (plane units), a constant speed per lamp
const weight = (id: LampId, s: number) =>
  id === 'middle' ? enter(s, t.on, 0.2) * (1 - enter(s, t.nook, 0.3)) + enter(s, t.payoff + 0.25, 0.35)
    : id === 'nook' ? enter(s, t.nook + 0.35, 0.3) * (1 - enter(s, t.dome, 0.3))
      : enter(s, t.dome + 0.3, 0.3) * (1 - enter(s, t.payoff, 0.3));
const START: Record<LampId, number> = { middle: t.on, nook: t.nook + 0.4, dome: t.dome + 0.3 };
const SPEED: Record<LampId, number> = { middle: 3.2, nook: 6, dome: 8 };
const reach = (id: LampId, s: number) => id === 'middle' && s > t.nook ? 99 : Math.max(0, (s - START[id]) * SPEED[id]);
const GLOW_IN: Record<LampId, [number, number]> = { middle: [t.on + 0.7, 1.8], nook: [t.nook + 0.6, 0.8], dome: [t.dome + 0.4, 0.7] };
// where the lamp stands: it glides between its three places
const lampAt = (s: number): Pt => {
  const a = move(s, t.nook, 0.45), b = move(s, t.dome, 0.4), c = move(s, t.payoff, 0.4);
  const m = D.lamps.middle, n = D.lamps.nook, d = D.lamps.dome;
  return [0, 1].map(i => lerp(lerp(lerp(m[i], n[i], a), d[i], b), m[i], c)) as Pt; };

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flatK = 1 - useMoment(MOMENT, END_AT);
  // the explaining lines turn the light down and show one end's geometry
  const explain = enter(s, t.ellipse, 0.4) * (1 - enter(s, t.trap + 0.1, 0.4));
  const on = enter(s, t.on, 0.3);
  const w = Object.fromEntries(LAMPS.map(id => [id, weight(id, s)])) as Record<LampId, number>;
  const litOf = (p: PartId) => LAMPS.reduce((m, id) => Math.max(m, (D.lit[id] as string[]).includes(p)
    ? w[id] * (id === 'middle' && s > t.nook ? 1 : enter(s, GLOW_IN[id][0], GLOW_IN[id][1])) : 0), 0);
  const lamp = lampAt(s);
  const foci = enter(s, t.foci, 0.3) * (1 - enter(s, t.nook, 0.3));
  const payoff = enter(s, t.payoff + 0.3, 0.5);
  const darkIn = enter(s, t.four, 0.3);
  const demoLen = Math.max(0, s - t.rule - 0.2) * 1.5;
  const demo = enter(s, t.rule, 0.2) * (1 - enter(s, t.trap, 0.35));
  return (
    <AbsoluteFill>
      <Halo x={P.cx} y={P.cy} r={560} color={C.amber} opacity={0.75 * payoff * flatK} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {PARTS.map(p => {
          const k = litOf(p) * (1 - explain);
          const base = mix(UNLIT, DARK, on * (1 - explain * (p.startsWith('dome') ? 1 : 0.25)));
          return <Solid key={p} pts={D.parts[p] as Pt[]} color={mix(base, LITCOL, k)} depth={36} bevel={0} />; })}
        {(D.segs as Pt[][]).map((q, i) => <Tube key={i} path={q.map(([x, y]) => [x, y, 0.05] as V3)} r={6} color={WALL} />)}
        {(D.segs as Pt[][]).flat().map((q, i) => <Ball key={i} at={[q[0], q[1], 0.05]} r={6} color={WALL} />)}
        {(D.arcs as Pt[][]).map((q, i) => <Tube key={i} path={q.map(([x, y]) => [x, y, 0.05] as V3)} r={6 + 5 * explain}
          color={mix(WALL, C.blueL, explain)} />)}
        <Ball at={[lamp[0], lamp[1], 0.09]} r={21} color={s < t.on ? C.muted : LAMP_COL} glow={s >= t.on} opacity={Math.max(0.001, 1 - explain)} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flatK }}>
        <GlowDefs />
        {/* the traced rays: a dozen to a path, so crossings build up brightness */}
        {LAMPS.map(id => { const o = w[id] * (1 - explain); const len = reach(id, s); if (o < 0.01 || len <= 0) return null;
          const rs = D.rays[id] as Pt[][];
          return <g key={id} opacity={o} style={{ mixBlendMode: 'screen' }}>
            {Array.from({ length: 12 }, (_, g) => <path key={g} d={rs.filter((_, i) => i % 12 === g).map(r => line(upTo(r, len))).join('')}
              fill="none" stroke="#ffe9ae" strokeWidth={3} strokeOpacity={0.3} strokeLinejoin="round" />)}</g>; })}
        {s >= t.on && <circle cx={P.x(lamp[0])} cy={P.y(lamp[1])} r={24} fill={LAMP_COL} filter="url(#bloom)" opacity={on * (1 - explain)} />}
        {/* the other half of the ellipse, dashed */}
        <path d={line(D.ghost as Pt[])} fill="none" stroke={C.blueL} strokeWidth={5} strokeDasharray="4 16" strokeLinecap="round"
          opacity={explain * enter(s, t.ellipse + 0.4, 0.4)} />
        {/* the gap between the right end's foci, then the rays that use it */}
        <line x1={P.x(D.H)} y1={P.y(-D.C)} x2={P.x(D.H)} y2={P.y(D.C)} stroke={C.violetL} strokeWidth={8} strokeDasharray="2 18" strokeLinecap="round" opacity={demo} />
        {(D.demo as Pt[][]).map((r, i) => <path key={i} d={line(upTo(r, demoLen))} fill="none" stroke={C.amber} strokeWidth={7} strokeLinejoin="round"
          strokeLinecap="round" filter="url(#glowSoft)" opacity={demo} />)}
        {(D.foci as Pt[]).map(([x, y], i) => <circle key={i} cx={P.x(x)} cy={P.y(y)} r={17 * foci} fill={C.violetL} stroke={C.bg} strokeWidth={4} opacity={foci} />)}
        {/* the dark parts, named */}
        {[...NOOKS, 'middle' as PartId].map(p => {
          const lit = litOf(p); const isMid = p === 'middle';
          const o = (isMid ? w.nook * enter(s, t.goes - 0.45, 0.3) : darkIn * (1 - lit) * (1 - explain)); if (o < 0.01) return null;
          const [cx, cy] = (D.centres as Record<string, number[]>)[p];
          return <g key={p} opacity={o}>
            {!isMid && <polygon points={(D.parts[p] as Pt[]).map(([x, y]) => `${P.x(x)},${P.y(y)}`).join(' ')} fill="none" stroke={C.violetL} strokeWidth={7}
              strokeLinejoin="round" filter="url(#glowSoft)" />}
            <text x={P.x(cx)} y={P.y(cy) + (isMid ? 18 : 14)} textAnchor="middle" fill={C.violetL} fontSize={isMid ? 60 : 42} fontWeight={800} style={{ fontFamily: FONT }}>{D.labels.dark}</text>
          </g>; })}
        {/* one focus named, on the right end */}
        <text x={P.x(D.H) + 30} y={P.y(D.C) + 14} fill={C.violetL} fontSize={40} fontWeight={800} opacity={foci * explain * (1 - demo)} style={{ fontFamily: FONT }}>{D.labels.focus}</text>
        <text x={P.x(D.H) + 30} y={P.y(-D.C) + 14} fill={C.violetL} fontSize={40} fontWeight={800} opacity={foci * explain * (1 - demo)} style={{ fontFamily: FONT }}>{D.labels.focus}</text>
      </svg>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.on, kind: 'tick', volume: 0.3 }, { at: t.four, kind: 'pop' }, { at: t.nook + 0.4, kind: 'tick', volume: 0.3 },
      { at: t.dome + 0.3, kind: 'tick', volume: 0.3 }, { at: t.payoff + 0.3, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
