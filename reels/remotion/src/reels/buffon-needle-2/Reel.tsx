// buffon-needle-2: needles dropped on a lined floor, counted, divided, and out comes pi.
// Every needle, count and estimate comes from data.json (one seeded run in compute.py); every beat from the voice.
// The floor is a window onto the plane: `view` zooms and pans it, and 2D needles are pinned through the 3D camera.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, SERIF, Solid, Stage3D, TeachShell, Tube, beats, camAt, coldOpen, enter, exit, lerp, move, plane, project, useMoment } from '../../kit';
import type { V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 990, 76);              // 1 gap = 76 px at zoom 1: the floor spans x 65–1015, y 667–1313
const t = {
  half: B.line('half'), one: B.line('one'), misses: B.word('one', 'misses'), two: B.line('two'), crosses: B.word('two', 'across'),
  many: B.line('many'), manyEnd: B.lineEnd('many'), count: B.line('count'), divide: B.line('divide'), three: B.word('divide', 'three'),
  why: B.line('why'), spin: B.line('spin'), any: B.word('spin', 'any'), there: B.word('spin', "there's"),
  payoff: B.line('payoff'), thats: B.word('payoff', "that's"), pt: B.word('payoff', 'three'),
};
export const REVEAL_AT = t.thats;
// the one 3D moment: the floor tips back once pi has been read out
export const MOMENT = { at: t.thats + 0.4, dur: 2.2 };
export const END_AT = Math.max(B.end + 1.4, MOMENT.at + MOMENT.dur + 0.1);
export const DURATION = END_AT + 2.8;
export const COLD_OPEN = coldOpen(vo, t.thats - 0.1);

const [FX, FY] = D.floor;
const needles = D.needles as number[][];
const HERO = 6;                              // the seventh needle: clearly across a line (the fifth only just crossed one)
const at = (i: number): Pt => [needles[i][0], needles[i][1]];
// the view: focus and zoom, moved on the beats
const VIEWS: { at: number; dur: number; f: Pt; z: number }[] = [
  { at: 0, dur: 0.1, f: [0, 0], z: 5 },
  { at: t.one - 0.2, dur: 0.6, f: at(0), z: 5 },
  { at: t.two - 0.2, dur: 0.8, f: at(HERO), z: 5 },
  { at: t.many, dur: 1.1, f: [0, 0], z: 1 },
  { at: t.spin - 0.2, dur: 0.9, f: at(HERO), z: 14 },
  { at: t.payoff - 0.2, dur: 0.9, f: [0, 0], z: 1 },
];
const view = (s: number) => {
  let f = VIEWS[0].f, lz = Math.log(VIEWS[0].z);
  for (const v of VIEWS.slice(1)) { const k = move(s, v.at, v.dur); f = [lerp(f[0], v.f[0], k), lerp(f[1], v.f[1], k)]; lz = lerp(lz, Math.log(v.z), k); }
  const z = Math.exp(lz), lim = (c: number, h: number) => Math.max(-h + h / z, Math.min(h - h / z, c));   // never look off the floor
  return { z, fx: lim(f[0], FX), fy: lim(f[1], FY) }; };

const FRONT = 14 / P.unit;                   // needles lie on the boards' top face
const dropped = (s: number) => s < t.one + 0.3 ? 0 : s < t.two ? 1 : s < t.many ? 1 + Math.round(HERO * Math.min(1, (s - t.two) / Math.max(0.2, t.crosses - t.two)))
  : Math.round(lerp(HERO + 1, needles.length, Math.min(1, Math.max(0, (s - t.many - 0.5) / (t.manyEnd - t.many)))));

const Num: React.FC<{ name: string; v: string; color?: string; o: number }> = ({ name, v, color = C.text, o }) =>
  <div style={{ opacity: o, textAlign: 'center' }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 3, textTransform: 'uppercase', color: C.muted, whiteSpace: 'nowrap' }}>{name}</div>
    <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.05, color, fontVariantNumeric: 'tabular-nums' }}>{v}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const { z, fx, fy } = view(s);
  const cam = camAt(P, 'flat', s, MOMENT, END_AT);
  const m = (p: Pt): Pt => [(p[0] - fx) * z, (p[1] - fy) * z];
  const px = (p: Pt) => project(cam, [...m(p), FRONT] as V3);
  const clampY = (y: number) => Math.max(-FY, Math.min(FY, y));
  // the boards between the lines, cut to the window
  const edges = [-FY, ...D.lines, FY];
  const boards = edges.slice(1).map((hi, i) => ({ i, lo: clampY((edges[i] - fy) * z), hi: clampY((hi - fy) * z) })).filter(b => b.hi - b.lo > 0.05);
  const n = dropped(s), crossed = n ? D.cum[n - 1] : 0;
  const L = D.labels;
  const spin = enter(s, t.spin, 0.4) * (1 - enter(s, t.payoff - 0.2, 0.4));
  const field = (1 - spin) * Math.max(0, Math.min(1, (9 - z) / 3));   // hidden while zoomed right in on one needle
  const hot = enter(s, t.count, 0.4);                              // the ones that cross light up
  const ruler = enter(s, t.half - 0.1, 0.3) * exit(s, t.one, 0.3);
  const second = enter(s, B.word('half', 'half'), 0.4);
  // the turning needle: half a turn sweeps the whole circle
  const [hx, hy, ha] = needles[HERO]; const turn = Math.PI * move(s, t.any - 0.2, t.there - t.any + 0.5);
  const h = D.L / 2;
  const tip = (a: number, sg: number): Pt => m([hx + sg * h * Math.cos(a), hy + sg * h * Math.sin(a)]);
  const wedge = (sg: number): Pt[] => [m([hx, hy]), ...Array.from({ length: 41 }, (_, k) => tip(ha + (turn * k) / 40, sg))];
  const table = enter(s, t.payoff + 0.3, 0.4);
  const w = 3.4 + 1.7 * (z - 1);
  const big = enter(s, t.thats - 0.35, 0.25);

  return <AbsoluteFill>
    <Stage3D P={P} moment={MOMENT} end={END_AT}>
      {boards.map(b => <Solid key={b.i} pts={[[-FX, b.lo], [FX, b.lo], [FX, b.hi], [-FX, b.hi]]} color={b.i % 2 ? '#1b3570' : '#142a5c'} depth={22} bevel={2} />)}
      {spin > 0 && turn > 0.02 && [1, -1].map(g => <Solid key={g} pts={wedge(g)} color={C.amber} depth={10} bevel={1} z={0.2} opacity={0.75 * spin} />)}
      {spin > 0 && <Tube path={[[...tip(ha + turn, -1), 0.4], [...tip(ha + turn, 1), 0.4]]} r={13} color={C.text} opacity={spin} />}
      {ruler > 0 && (D.ruler as Pt[][]).map((r, k) => <Tube key={k} path={[[...m(r[0]), 0.3], [...m(r[1]), 0.3]]} r={16}
        color={k ? C.violetL : C.blueL} opacity={ruler * (k ? second : 1)} />)}
    </Stage3D>
    <svg width={1080} height={1920} style={{ position: 'absolute' }}>
      {/* the lines on the floor */}
      {D.lines.map(y => { const yy = (y - fy) * z; if (Math.abs(yy) > FY) return null;
        const a = project(cam, [-FX, yy, FRONT]), b = project(cam, [FX, yy, FRONT]);
        return <line key={y} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.textSoft} strokeWidth={z > 2 ? 6 : 2.5} opacity={0.8} />; })}
      {/* the needles that have landed */}
      <clipPath id="floor"><rect x={P.x(-FX)} y={P.y(FY)} width={2 * FX * P.unit} height={2 * FY * P.unit} /></clipPath>
      <g opacity={field} clipPath={flat === 1 ? 'url(#floor)' : undefined}>{needles.slice(0, n).map(([x, y, a, c], i) => {
        const dx = h * Math.cos(a), dy = h * Math.sin(a); const q = m([x, y]);
        if (Math.abs(q[0]) > FX || Math.abs(q[1]) > FY - 0.1) return null;
        const p1 = px([x - dx, y - dy]), p2 = px([x + dx, y + dy]);
        const lit = c && (i === HERO ? s >= t.crosses : s >= t.many ? true : false);
        const land = i === 0 ? enter(s, t.one + 0.3, 0.3) : i === HERO && s < t.many ? enter(s, t.crosses - 0.3, 0.3) : 1;
        return <line key={i} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={lit ? C.amber : C.blueL} strokeLinecap="round"
          strokeWidth={w * (lit && s >= t.many ? 1 + 0.35 * hot : 1) * (1 + 0.8 * (1 - land))} opacity={land * (lit || s < t.many ? 1 : 0.75 - 0.4 * hot)} />; })}</g>
    </svg>
    <div style={{ position: 'absolute', left: 60, right: 60, top: 536, opacity: flat, display: 'flex', justifyContent: 'space-between' }}>
      {table < 1 && <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-around', opacity: 1 - table }}>
        <Num name="dropped" v={n.toLocaleString('en-US')} color={C.blueL} o={enter(s, t.one, 0.3)} />
        <Num name="÷ crossed" v={crossed.toLocaleString('en-US')} color={C.amber} o={enter(s, t.one, 0.3)} />
        <Num name="equals" v={L.estimate} o={enter(s, t.three - 0.1, 0.3)} />
      </div>}
      {table > 0 && <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-around', opacity: table }}>
        {L.runs.map(([k, v], i) => <Num key={k} name={`${k} needles`} v={v} color={i === L.runs.length - 1 ? C.amber : C.textSoft}
          o={i === L.runs.length - 1 ? enter(s, t.pt - 0.1, 0.3) : 1} />)}
      </div>}
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 850, textAlign: 'center', fontFamily: SERIF, fontSize: 330, lineHeight: 0.85, color: C.amber,
      textShadow: '0 0 60px rgba(3,6,16,1), 0 0 30px rgba(3,6,16,1), 0 0 90px rgba(251,191,36,0.7)', opacity: big * flat }}>π</div>
  </AbsoluteFill>; };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.one + 0.3, kind: 'tick' }, { at: t.crosses - 0.1, kind: 'pop' }, { at: t.many + 0.3, kind: 'whoosh', volume: 0.18 }, { at: t.thats, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
