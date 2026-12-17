// hilbert-hotel-2: "A full hotel still has room". Endless rooms, all taken; everyone moves one room up and room one
// is free; a bus of endless passengers arrives, everyone doubles their room number, and the odd rooms take the bus.
// Cold open: the full hotel after the bus (blue guests in the even rooms, amber passengers in the odd ones).
// Every position and label comes from data.json (compute.py); every timing from the voice (beats).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, GlowDefs, Halo, SERIF, Solid, Stage3D, TeachShell, Tex, beats, coldOpen, enter, exit, lerp, move, plane, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type Pt = [number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 930, 96);              // room k at x = k − 5.5: rooms 1–10 fill x 113–967; rooms 11–12 run off the edge
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const L = D.labels;
const ROOMS = D.rooms as { n: number; x: number; pts: Pt[] }[];
const NR = ROOMS.length;
const xOf = (k: number) => k - 5.5;                               // plane x of room k
const rx = (k: number) => P.x(xOf(k));                          // px of room k's centre (compute.py room_x)
const GY = D.guestY, TOP = D.floor + D.H, BUS_Y = TOP + 1.45, Z = 0.45;

const t = {
  rooms: B.line('rooms'), guests: B.line('guests'), arrive: B.line('arrive'), moves: B.word('arrive', 'moves'),
  example: B.line('example'), two: B.word('example', 'two'), three: B.word('example', 'three'), four: B.word('example', 'four'),
  rule: B.line('rule'), empty: B.line('empty'), emptyW: B.word('empty', 'empty'), emptyEnd: B.lineEnd('empty'),
  bus: B.line('bus'), double: B.line('double'), dbl: B.word('double', 'double'), odd: B.line('odd'), fill: B.line('fill'),
  payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
// the one 3D moment: the payoff line, once every guest has a room and nothing is being read
export const MOMENT = { at: t.payoff + 0.45, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 0.45)) };
// the cold open: the full hotel after the bus, just as the payoff line starts
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.25);

const SHIFT_DUR = Math.min(1.3, t.example - t.moves - 0.05);
const DBL_DUR = Math.min(1.5, t.odd - t.dbl - 0.1);
const NEW_IN = t.emptyEnd - 0.45;                 // the new guest walks into room one as "empty" is said
/** a hop from room a to room b (room numbers may be fractional during the move), k 0→1 */
const hop = (a: number, b: number, k: number, h: number): [number, number] => [lerp(xOf(a), xOf(b), k), GY + h * Math.sin(Math.PI * k)];

/** where the guest who started in room g is at time s (plane x, y); old guests g = 1..NR */
const guestAt = (g: number, s: number): [number, number] => {
  const k1 = move(s, t.moves, SHIFT_DUR), k2 = move(s, t.dbl, DBL_DUR);
  const r1 = D.shift[String(g) as keyof typeof D.shift] as number;
  if (k2 <= 0) return hop(g, r1, k1, 0.85);
  return hop(r1, 2 * r1, k2, Math.min(1.25, 0.5 + 0.12 * r1)); };
/** the new guest: walks in from the left into room 1, then doubles to room 2 with everyone else */
const newAt = (s: number): [number, number] => {
  const k = move(s, NEW_IN, 0.9), k2 = move(s, t.dbl, DBL_DUR);
  if (k2 <= 0) return [lerp(xOf(-0.6), xOf(1), k), GY];
  return hop(1, D.double['1'], k2, 0.55); };
/** bus passenger j (1, 2, …): a seat on the bus over room 2j − 1, then a drop into it */
const BUS_IN = 1.4;
const busOff = (s: number) => (1 - move(s, t.bus, BUS_IN)) * 12;          // the bus slides in from the right
const passAt = (j: number, s: number): [number, number] => {
  const room = 2 * j - 1, k = move(s, t.fill - 0.25 + 0.09 * j, 0.7);
  return [xOf(room) + busOff(s), lerp(BUS_Y, GY, k)]; };

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const mk = useMoment(MOMENT, END_AT), flat = 1 - mk;
  const roomIn = (n: number) => enter(s, t.rooms + 0.12 * (n - 1), 0.4);
  const guestIn = (g: number) => enter(s, t.guests + 0.06 * (g - 1), 0.35);
  const busIn = enter(s, t.bus, 0.3);
  const oddOn = enter(s, t.odd, 0.35) * (1 - enter(s, t.fill + 0.4, 0.4));
  const ruleOn = enter(s, t.rule, 0.35) * exit(s, t.bus, 0.35);
  const dblOn = enter(s, t.dbl, 0.35) * exit(s, t.odd + 0.2, 0.35);
  const emptyOn = enter(s, t.emptyW, 0.3) * (1 - enter(s, NEW_IN + 0.5, 0.3));
  const exOn = (w: number) => enter(s, w, 0.3) * exit(s, t.rule + 0.4, 0.35);
  const payoff = enter(s, t.payoff, 0.6);
  const passengers = Array.from({ length: 7 }, (_, i) => i + 1);
  return (
    <AbsoluteFill>
      <Halo x={P.cx} y={P.y(0.2)} r={620} color={C.amber} opacity={0.75 * payoff * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {ROOMS.map(r => <Solid key={r.n} pts={r.pts} color={C.violet} depth={44} opacity={roomIn(r.n) > 0.02 ? 0.5 : 0} z={-0.4 * (1 - roomIn(r.n))} />)}
        {ROOMS.map(r => { const [x, y] = guestAt(r.n, s);
          return <Ball key={r.n} at={[x, y, Z]} r={36} color={C.blueL} opacity={guestIn(r.n) > 0.05 ? 1 : 0} />; })}
        {s >= NEW_IN - 0.2 && <Ball at={[...newAt(s), Z]} r={36} color={C.amber} />}
        {busIn > 0 && <Solid pts={[[xOf(0.35) + busOff(s), BUS_Y - 0.5], [xOf(14) + busOff(s), BUS_Y - 0.5], [xOf(14) + busOff(s), BUS_Y + 0.5], [xOf(0.35) + busOff(s), BUS_Y + 0.5]]}
          color={C.amber} depth={30} opacity={0.999} z={-0.3} />}
        {busIn > 0 && passengers.map(j => { const [x, y] = passAt(j, s); return <Ball key={j} at={[x, y, Z]} r={36} color={C.amber} />; })}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {/* odd rooms glow while they are free */}
        {D.odd.map(n => <rect key={n} x={rx(n) - (D.W / 2) * P.unit - 6} y={P.y(TOP) - 6} width={D.W * P.unit + 12} height={D.H * P.unit + 12}
          rx={8} fill="none" stroke={C.amber} strokeWidth={7} filter="url(#glowSoft)" opacity={oddOn} />)}
        {/* the example hops: 1 → 2, 2 → 3, 3 → 4 */}
        {[t.two, t.three, t.four].map((w, i) => { const a = rx(i + 1), b = rx(i + 2), y = P.y(TOP) - 16;
          return <path key={i} d={`M${a},${y} Q${(a + b) / 2},${y - 130} ${b - 10},${y - 4}`} fill="none" stroke={C.amber} strokeWidth={12}
            strokeLinecap="round" filter="url(#glowSoft)" opacity={exOn(w)} />; })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: flat }}>
        {ROOMS.map((r, i) => <div key={r.n} style={{ position: 'absolute', left: rx(r.n) - 50, width: 100, top: P.y(D.floor) + 14, textAlign: 'center',
          fontSize: 40, fontWeight: 800, color: oddOn > 0.5 && r.n % 2 ? C.amber : C.textSoft, opacity: roomIn(r.n) }}>{L.rooms[i]}</div>)}
        {/* the example's readout */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: P.y(D.floor) + 72, textAlign: 'center', fontSize: 60, fontWeight: 800, color: C.amber }}>
          {L.example.map((e, i) => <span key={i} style={{ opacity: exOn([t.two, t.three, t.four][i]), margin: '0 22px' }}>{e}</span>)}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: P.y(D.floor) + 72, textAlign: 'center', opacity: ruleOn }}><Tex tex={L.shift} color={C.amber} size={80} /></div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: P.y(D.floor) + 72, textAlign: 'center', opacity: dblOn, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 40 }}>
          <Tex tex={L.double} color={C.text} size={60} />
          <span style={{ fontSize: 52, fontWeight: 800, color: C.textSoft }}>{L.doubleEx.join('   ')}</span></div>
        <div style={{ position: 'absolute', left: rx(1) - 100, width: 200, top: P.y(TOP) - 150, textAlign: 'center', fontFamily: SERIF,
          fontStyle: 'italic', fontSize: 50, color: C.amber, opacity: emptyOn }}>{L.empty}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: P.y(D.floor) + 76, textAlign: 'center', fontFamily: SERIF, fontSize: 46,
          letterSpacing: 3, textTransform: 'uppercase', color: C.amber, opacity: oddOn }}>{L.odd}</div>
      </div>
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.moves, kind: 'whoosh', volume: 0.16 }, { at: NEW_IN + 0.8, kind: 'pop', volume: 0.25 }, { at: t.dbl, kind: 'whoosh', volume: 0.16 },
      { at: t.fill + 0.4, kind: 'chime', volume: 0.25 }]}>
    <Scene />
  </TeachShell>;
