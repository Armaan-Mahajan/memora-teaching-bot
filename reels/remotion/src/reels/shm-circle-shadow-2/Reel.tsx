// shm-circle-shadow-2: "A bouncing spring is a shadow". A weight on a spring (simulated in compute.py, F = −kx) and a ball
// going round a circle at a steady speed, lit from the side: the ball's shadow on the wall and the weight move together.
// Then why: seen side on, the ball's centre-ward pull grows with height exactly like the spring's.
// Cold open: everything lined up, both pulls drawn (the payoff picture), then the reel rewinds and builds it.
// Every position and arrow comes from data.json; every beat from the voice. The motion plays at real speed, one clock
// for both from "let go" (shown with <SpeedTag slow={1}>).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, Halo, Solid, SpeedTag, Stage3D, TeachShell, Tube, beats, coldOpen, enter, move, lerp, plane, sampleAt, useMoment } from '../../kit';
import type { Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

type V3 = [number, number, number];
const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 950, 1600);           // metres: 1 m = 1600 px, so the 15 cm swing is 240 px each way
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;
const A = D.A, CX = D.cx, SX = D.sx, WALL = D.wall, CEIL = D.ceil;
const HALF = 0.032;                         // the weight block's half-size (m), drawing only

const t = {
  hook: B.line('hook'), weight: B.line('weight'), down: B.word('weight', 'down'), go: B.word('weight', 'go'),
  bounce: B.line('bounce'), circle: B.line('circle'), light: B.line('light'), shadow: B.line('shadow'),
  match: B.line('match'), together: B.word('match', 'together'), pull: B.line('pull'), ballPull: B.line('ball-pull'),
  seen: B.word('ball-pull', 'its'), payoff: B.line('payoff'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.payoff + 0.9);
// the one 3D moment: late in the payoff line (after the cold-open picture time), when nothing is read off the picture
export const MOMENT = { at: t.payoff + 1.4, dur: Math.min(2.8, END_AT - 0.5 - (t.payoff + 1.4)) };

// one clock, real speed, from "go"; before it the weight rests at the middle, then is pulled down by hand during "weight"
const clock = (s: number) => s - t.go;
const state = (s: number): number[] => sampleAt(D.rows, D.hz, Math.max(0, clock(s)));

/** the spring as a coil from the ceiling to the top of the weight: 12 turns, radius 3 cm, its depth along z */
const coil = (top: number, bottom: number): V3[] => {
  const n = 12 * 18, out: V3[] = [[SX, top, 0]];
  for (let i = 0; i <= n; i++) { const k = i / n, a = 2 * Math.PI * 12 * k;
    out.push([SX + 0.03 * Math.cos(a) * Math.sin(Math.PI * Math.min(1, k * 12) / 2), lerp(top - 0.012, bottom + 0.012, k), 0.03 * Math.sin(a)]); }
  out.push([SX, bottom, 0]); return out; };
const box = (cx: number, cy: number, hw: number, hh: number): [number, number][] => [[cx - hw, cy - hh], [cx + hw, cy - hh], [cx + hw, cy + hh], [cx - hw, cy + hh]];

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const flat = 1 - useMoment(MOMENT, END_AT);
  const r = state(s);
  // before "go": rest at the middle, then pulled down to −A during "weight" (by hand, not physics)
  const y = s < t.go ? lerp(0, -A, move(s, t.down, Math.max(0.2, t.go - t.down - 0.05))) : r[0];
  const bx = r[2], by = r[3];
  const circleOn = enter(s, t.circle, 0.5);
  const lightOn = enter(s, t.light, 0.5);
  const matchOn = enter(s, t.match, 0.4);
  const pullOn = enter(s, t.pull, 0.4);
  const ballPullOn = enter(s, t.ballPull, 0.4);
  const sidePullOn = enter(s, t.seen, 0.4);
  const payoff = enter(s, t.payoff, 0.6);
  const fs = -D.k * y * D.fscale;                         // the spring's pull, drawn (m on the plane)
  const fb = D.mw2 * D.fscale;                            // the ball's centre-ward pull per metre from the centre
  const rays = [-0.12, -0.06, 0, 0.06, 0.12].map(f => f / 0.15 * A);

  return (
    <AbsoluteFill>
      <Halo x={P.x(WALL)} y={P.y(by)} r={260} color={C.amber} opacity={0.8 * payoff * flat} />
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {/* the ceiling, the spring, the weight */}
        <Solid pts={box(SX, CEIL + 0.012, 0.07, 0.012)} color={C.muted} depth={60} />
        <Tube path={coil(CEIL, y + HALF)} r={5} color={C.textSoft} />
        <Solid pts={box(SX, y, HALF + 0.006, HALF)} color={C.blueL} depth={70} />
        {/* the spring's pull on the weight: back toward the middle, longer the further it's stretched */}
        <Arrow3D from={[SX, y]} to={[SX, y + fs]} color={C.blueL} width={26} depth={30} z={0.04} opacity={pullOn} />
        {/* the circle (filled faintly), its rim, the ball */}
        <Solid pts={D.circle as [number, number][]} color={C.violet} depth={12} opacity={0.38 * circleOn} />
        <Tube path={(D.circle as [number, number][]).map(([a, b]) => [a, b, 0.006] as V3)} r={6} color={C.violetL} opacity={circleOn} />
        <Ball at={[bx, by, 0.02]} r={26} color={C.violetL} opacity={circleOn} />
        {/* the ball's pull toward the centre, and its up-down part beside the shadow */}
        <Arrow3D from={[bx, by]} to={[bx - fb * (bx - CX), by - fb * by]} color={C.violetL} width={26} depth={30} z={0.04} opacity={ballPullOn} />
        <Arrow3D from={[WALL - 0.03, by]} to={[WALL - 0.03, by - fb * by]} color={C.amber} width={24} depth={30} z={0.04} opacity={sidePullOn} />
        {/* the light from the left, the wall, the shadow on it */}
        {rays.map((h, i) => <Tube key={i} path={[[CX - A - 0.02, h, -0.01], [WALL - 0.008, h, -0.01]]} r={2.5} color={C.amber} opacity={0.28 * lightOn * (1 - 0.6 * matchOn)} />)}
        <Solid pts={box(WALL, 0, 0.006, A + 0.03)} color={C.textSoft} depth={40} opacity={0.75 * lightOn} />
        <Solid pts={box(WALL + 0.008, by, 0.004, 0.024)} color={C.amber} depth={44} opacity={lightOn} />
        {/* lined up: ball, shadow, weight at one height */}
        <Tube path={[[bx, by, 0.03], [SX - HALF - 0.006, y, 0.03]]} r={4} color={C.amber} opacity={0.85 * matchOn} />
      </Stage3D>
      <SpeedTag slow={1} x={70} y={548} align="left" opacity={enter(s, t.go, 0.3) * flat} />
    </AbsoluteFill>); };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.go, kind: 'pop', volume: 0.25 }, { at: t.together, kind: 'chime', volume: 0.3 }]}>
    <Scene />
  </TeachShell>;
