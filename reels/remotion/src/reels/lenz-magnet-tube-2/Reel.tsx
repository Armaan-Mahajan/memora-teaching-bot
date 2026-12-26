// lenz-magnet-tube-2: "Copper can brake a falling magnet". Two copper pipes, a plain slug and a magnet of the same size and
// weight, raced at real speed; then the magnet's fall again at a tenth of the speed, with the currents it drives in the copper.
// A 3D topic: orbit camera, no MOMENT. Falls, currents, shapes and labels come from data.json (simulated and checked by
// compute.py); every beat comes from the voice. The pipes are drawn with the front cut away; units are centimetres.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, GlowDefs, Halo, SERIF, SpeedTag, Stage3D, Surface, TeachShell, Tube, beats, camAt, coldOpen, enter, lerp, move, orbitCam, plane, project, sampleAt } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const FAR = 24.5, NEAR = 100;               // px per cm: both pipes / the close-up
const P = plane(540, 925, NEAR);            // px sizes → cm for the close-up; far-view solids are given in cm
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  slug: B.line('slug'), falls: B.word('slug', 'about'), ask: B.line('ask'), about: B.word('answer', 'about'), ring: B.line('ring'),
  field: B.word('ring', 'field'), current: B.word('ring', 'current'), push: B.line('push'), below: B.word('push', 'below'), above: B.word('push', 'above'),
  level: B.line('level'), balances: B.word('level', 'balances'), speed: B.word('level', 'steady'), payoff: B.line('payoff'), brakes: B.word('payoff', 'brakes'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 1.2);

// the race runs at real speed: the magnet is let go so that it lands just before "About three seconds"
const SLUG_AT = t.falls - 0.35, MAG_AT = t.about - 0.08 - D.Tm;
const checkRace = () => { if (MAG_AT < t.ask) throw new Error(`lenz: the magnet's real ${D.Tm.toFixed(2)} s fall doesn't fit between "ask" and "About": ` +
  `it would start ${(t.ask - MAG_AT).toFixed(2)} s too early. Rewrite the lines; never change the speed.`); };
// the close-up: the same fall from FROM seconds in, ten times slower
const SLOW = 10, FROM = 0.62, CUT = t.ring;
const zoom = (s: number) => move(s, CUT, 0.9);

const PIPE = D.pipe; const XS = -6, XM = 6;                                   // the two pipes' axes (cm)
const VIEW = 3.45;                                                            // half the length of pipe the close-up shows
const magY = (s: number) => s < CUT ? sampleAt(D.fall, D.hz, s - MAG_AT, D.Tm)[0] : sampleAt(D.fall, D.hz, FROM + (s - CUT) / SLOW, D.Tm)[0];
const slugY = (s: number) => sampleAt(D.slug, D.hz, s - SLUG_AT, D.Ts)[0];
const camFn = (s: number): Cam => { const k = zoom(s); const ppu = Math.exp(lerp(Math.log(FAR), Math.log(NEAR), k)); const lift = 90 / ppu;
  return orbitCam({ az: lerp(-0.1 + 0.012 * s, 0.1 * Math.sin(0.35 * s), k), el: lerp(0.1, 0.24, k), fov: 28, framing: 990 / ppu,
    target: [lerp(0, XM, k), lerp(PIPE.h / 2 + 0.6, magY(s), k) + lift, 0] }); };

const COPPER = '#d9824a';                                                     // the metal's own colour
const LOOP = D.ring as [number, number][];
const wall = (pts: number[][], x: number, y0: number, y1: number): V3[][] => pts.map(([a, b]) => [[x + a, y0, b], [x + a, y1, b]] as V3[]);
const between = (a: number[][], b: number[][], x: number, y: number): V3[][] => a.map((p, i) => [[x + p[0], y, p[1]], [x + b[i][0], y, b[i][1]]] as V3[]);
const Pipe: React.FC<{ x: number; y0: number; y1: number; opacity?: number }> = ({ x, y0, y1, opacity = 1 }) => <>
  <Surface grid={wall(D.outer, x, y0, y1)} color={COPPER} opacity={opacity} />
  <Surface grid={wall(D.inner, x, y0, y1)} color={COPPER} opacity={opacity} />
  {D.lips.map((l, i) => <Surface key={i} grid={wall(l, x, y0, y1)} color="#f0a878" opacity={opacity} />)}
  <Surface grid={between(D.inner, D.outer, x, y1)} color="#f0a878" opacity={opacity} />
  <Surface grid={between(D.inner, D.outer, x, y0)} color="#f0a878" opacity={opacity} />
</>;
const ROUND = D.round as [number, number][]; const MR = D.magnet.r, HH = D.magnet.h / 2;
const cap = (x: number, y: number): V3[][] => ROUND.map(([a, b]) => [[x, y, 0], [x + a, y, b]] as V3[]);
const Cyl: React.FC<{ x: number; y: number; top: string; bottom: string; opacity?: number }> = ({ x, y, top, bottom, opacity = 1 }) => <>
  <Surface grid={wall(ROUND, x, y, y + HH)} color={top} opacity={opacity} />
  <Surface grid={wall(ROUND, x, y - HH, y)} color={bottom} opacity={opacity} />
  <Surface grid={cap(x, y + HH)} color={top} opacity={opacity} />
  <Surface grid={cap(x, y - HH)} color={bottom} opacity={opacity} />
</>;

const CUR = D.current as [number, number][];
/** the current in a ring `dz` cm above the magnet's centre, as a share of the strongest (+: anticlockwise from above) */
const current = (dz: number) => { const step = CUR[1][0] - CUR[0][0], q = (dz - CUR[0][0]) / step; if (q <= 0 || q >= CUR.length - 1) return 0;
  const i = Math.floor(q); return lerp(CUR[i][1], CUR[i + 1][1], q - i); };
const RINGS = Array.from({ length: Math.floor(PIPE.h) }, (_, i) => PIPE.y0 + 0.5 + i);       // one drawn ring per centimetre of pipe

const Tag: React.FC<{ x: number; y: number; align?: 'left' | 'right' | 'center'; color?: string; size?: number; opacity: number; children: React.ReactNode }> =
  ({ x, y, align = 'left', color = C.text, size = 40, opacity, children }) =>
  <div style={{ position: 'absolute', top: y, transform: 'translateY(-50%)', ...(align === 'right' ? { right: 1080 - x } : align === 'center' ? { left: x - 150, width: 300 } : { left: x }),
    textAlign: align, fontFamily: FONT, fontSize: size, fontWeight: 800, color, opacity, textShadow: '0 2px 14px rgba(3,6,16,0.9)' }}>{children}</div>;
const Clock: React.FC<{ side: 'left' | 'right'; name: string; value: string; done: boolean; color: string; opacity: number }> = ({ side, name, value, done, color, opacity }) =>
  <div style={{ position: 'absolute', top: 820, [side]: 60, textAlign: side, opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 32, letterSpacing: 3, textTransform: 'uppercase', color: C.textSoft }}>{name}</div>
    <div style={{ fontFamily: FONT, fontSize: 76, fontWeight: 800, letterSpacing: -2, fontVariantNumeric: 'tabular-nums', color: done ? color : C.text }}>{value}</div>
  </div>;

const Scene: React.FC = () => {
  checkRace();
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const k = zoom(s), far = 1 - enter(s, CUT, 0.35), near = enter(s, CUT + 0.6, 0.35);
  const c = camAt(P, camFn, s); const pin = (p: V3) => project(c, p);
  const ym = magY(s), ys = slugY(s);
  const y0 = lerp(PIPE.y0, ym - VIEW, k), y1 = lerp(PIPE.y1, ym + VIEW, k);
  const magOn = s < CUT ? 1 : enter(s, CUT + 0.1, 0.4);
  const flow = enter(s, t.current - 0.1, 0.4), feel = enter(s, t.field - 0.2, 0.5);
  const payoff = enter(s, t.payoff, 0.5);
  const level = enter(s, t.level, 0.4) * (1 - payoff);
  const lower = enter(s, t.below, 0.3) * (1 - level), upper = enter(s, t.above, 0.3) * (1 - level);
  const names = near * (1 - level);
  const bal = enter(s, t.balances, 0.35) * (1 - payoff);
  const rings = near > 0 ? RINGS.filter(y => y > y0 + 0.12 && y < y1 - 0.12).map(y => ({ y, i: current(y - ym), dz: y - ym })) : [];
  const edgeFade = (y: number) => Math.min(1, (y - y0) / 0.5, (y1 - y) / 0.5);
  const spin = 1.5 * s;
  const lead = rings.filter(r => Math.abs(r.i) > 0.55);
  const tag = pin([XM + PIPE.ro, ym - 1.6, 0]), tagC = pin([XM - PIPE.ro, ym + 2.4, 0]);
  const n = pin([XM, ym + HH / 2, MR]), sp = pin([XM, ym - HH / 2, MR]);
  const pushAt = pin([XM - 3.75, ym - 2.1, 0]), weightAt = pin([XM + 3.75, ym - 2.1, 0]);
  // the speed since release, from the simulation: up, then level
  const G = { x: 805, y: 640, w: 205, h: 90, tMax: 0.4 };
  const gk = enter(s, t.speed - 0.3, 1.2);
  const graph = D.fall.slice(0, Math.max(2, Math.ceil(G.tMax * D.hz * gk))).map(([, v], i) => `${(G.x + (G.w * i) / (G.tMax * D.hz)).toFixed(1)},${(G.y + G.h - (G.h * v) / (D.vterm * 1.75)).toFixed(1)}`).join(' ');
  const slugT = Math.max(0, Math.min(D.Ts, s - SLUG_AT)), magT = Math.max(0, Math.min(D.Tm, s - MAG_AT));

  return (
    <AbsoluteFill>
      <Halo x={540} y={925} r={600} color={C.amber} opacity={0.85 * payoff} />
      <Stage3D P={P} cam={camFn}>
        {far > 0 && <>
          <Surface grid={[[[-11, 0, -4], [11, 0, -4]], [[-11, 0, 4], [11, 0, 4]]]} color={C.gridAxis} opacity={far} />
          <Pipe x={XS} y0={PIPE.y0} y1={PIPE.y1} opacity={far} />
          <Cyl x={XS} y={ys} top={C.textSoft} bottom={C.textSoft} opacity={far} />
        </>}
        <Pipe x={XM} y0={y0} y1={y1} />
        <Cyl x={XM} y={ym} top={C.violetL} bottom={C.blueL} opacity={magOn} />
        {rings.map(({ y, i }) => { const a = Math.abs(i); const on = near * edgeFade(y);
          return <React.Fragment key={y}>
            <Tube path={LOOP.map(([a1, b1]) => [XM + a1, y, b1] as V3)} r={4 + 9 * a * flow} color={flow > 0.5 && a > 0.12 ? C.amber : C.text} opacity={on * lerp(0.25 + 0.6 * a * feel, Math.max(0.12, a), flow)} />
            {flow > 0 && a > 0.3 && [0, 1, 2, 3, 4, 5].map(j => { const g = Math.sign(i) * spin + (j * Math.PI) / 3;
              return <Ball key={j} at={[XM + PIPE.mean * Math.sin(g), y, PIPE.mean * Math.cos(g)]} r={6 + 11 * a} color={C.text} opacity={flow * on * a} />; })}
          </React.Fragment>; })}
        <Arrow3D from={[XM, ym - 2.95]} to={[XM, ym - HH - 0.15]} z={2.6} width={56} depth={30} color={C.green} opacity={lower} />
        <Arrow3D from={[XM, ym + HH + 0.45]} to={[XM, ym + 3.4]} z={2.6} width={56} depth={30} color={C.green} opacity={upper} />
        <Arrow3D from={[XM - 3.75, ym - 1.5]} to={[XM - 3.75, ym + 1.5]} width={76} depth={40} color={C.green} opacity={bal} />
        <Arrow3D from={[XM + 3.75, ym + 1.5]} to={[XM + 3.75, ym - 1.5]} width={76} depth={40} color={C.text} opacity={enter(s, t.level, 0.4) * (1 - payoff)} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        {/* which way the current runs, on the front of the strongest rings */}
        {lead.map(({ y, i }) => { const g = 0.62 * Math.sign(i), d = 0.12 * Math.sign(i);
          const at = (q: number) => pin([XM + PIPE.mean * Math.sin(q), y, PIPE.mean * Math.cos(q)]);
          const [ax, ay] = at(g - d), [bx, by] = at(g + d); const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, h = 26;
          return <polygon key={y} points={`${ax + ux * 1.7 * h},${ay + uy * 1.7 * h} ${ax - uy * h},${ay + ux * h} ${ax + uy * h},${ay - ux * h}`} fill={C.amber} stroke={C.bg} strokeWidth={3}
            opacity={flow * near * edgeFade(y) * Math.min(1, (Math.abs(i) - 0.55) / 0.15)} />; })}
        {gk > 0 && level > 0 && <g opacity={level}>
          <polyline points={graph} fill="none" stroke={C.blueL} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" /></g>}
      </svg>
      <Tag x={n[0]} y={n[1]} align="center" color={C.bg} size={64} opacity={near * magOn}><span style={{ textShadow: 'none' }}>N</span></Tag>
      <Tag x={sp[0]} y={sp[1]} align="center" color={C.bg} size={64} opacity={near * magOn}><span style={{ textShadow: 'none' }}>S</span></Tag>
      <Tag x={tag[0] + 26} y={tag[1]} color={C.amber} opacity={names * flow}>current</Tag>
      <Tag x={tagC[0] - 26} y={tagC[1]} align="right" color={COPPER} opacity={names}>copper</Tag>
      <Tag x={pushAt[0]} y={pushAt[1]} align="center" color={C.green} opacity={bal}>drag<br />{D.labels.force}</Tag>
      <Tag x={weightAt[0]} y={weightAt[1]} align="center" opacity={enter(s, t.level, 0.4) * (1 - payoff)}>weight<br />{D.labels.force}</Tag>
      <Tag x={1010} y={585} align="right" color={C.blueL} size={52} opacity={level * enter(s, t.speed - 0.3, 0.3)}>{D.labels.speed}</Tag>
      <Clock side="left" name="plain slug" value={`${slugT.toFixed(2)} s`} done={slugT >= D.Ts} color={C.text} opacity={far * enter(s, t.slug, 0.3)} />
      <Clock side="right" name="magnet" value={`${magT.toFixed(2)} s`} done={magT >= D.Tm} color={C.amber} opacity={far * enter(s, t.ask, 0.3)} />
      <SpeedTag slow={1} x={60} y={546} align="left" opacity={far * enter(s, t.slug, 0.3)} />
      <SpeedTag slow={SLOW} x={60} y={546} align="left" opacity={near} />
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: SLUG_AT + D.Ts, kind: 'pop' }, { at: MAG_AT + D.Tm, kind: 'pop' }, { at: CUT, kind: 'whoosh', volume: 0.18 }, { at: t.below, kind: 'tick' }, { at: t.above, kind: 'tick' }, { at: t.brakes, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
