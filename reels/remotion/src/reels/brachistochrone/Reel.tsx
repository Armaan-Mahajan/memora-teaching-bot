// brachistochrone — "Which ramp is fastest?": three frictionless ramps race from A to B; the cycloid wins, and any ball
// released on the cycloid reaches the bottom at the same moment (the tautochrone).
// Every position and time comes from data.json (simulated and checked by compute.py); every beat comes from the voice.
// Slow motion is honest: one constant factor per sequence, shown on screen with <SpeedTag>.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, FONT, GlowDefs, Label, Solid, SpeedTag, Stage3D, TeachShell, Tube, beats, enter, exit, plane, sampleAt, useMoment } from '../../kit';
import type { Sfx, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(100, 540, 560);              // A at the origin, 1 m = 560 px: B lands at (980, 1100)
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type K = 'straight' | 'dive' | 'cycloid';
const KS: K[] = ['straight', 'dive', 'cycloid'];
const COL: Record<K, string> = { straight: C.blueL, dive: C.violetL, cycloid: C.amber };
const A = D.tracks.cycloid[0] as [number, number];
const Bpt = D.tracks.cycloid[D.tracks.cycloid.length - 1] as [number, number];
/** A ramp as a solid: the track, then down to the floor under the start (FORMAT.md "Fill the frame"). */
const solid = (k: K): [number, number][] => [...(D.tracks[k] as [number, number][]), [A[0], Bpt[1]]];
/** A track as a 3D path, drawn up to `reveal` (0..1) of its length in points. */
const track = (k: K, reveal = 1): [number, number, number][] => {
  const pts = D.tracks[k] as [number, number][]; const n = Math.max(2, Math.ceil(pts.length * reveal));
  return reveal <= 0 ? [] : pts.slice(0, n).map(([x, y]) => [x, y, FRONT]); };
const RAMP_DEPTH = 40, TRACK_R = 7, BALL_R = 17;   // px
const FRONT = RAMP_DEPTH / 2 / P.unit;             // tracks and balls run along the blocks' front edge (plane units, z)

const t = {
  ramps: B.word('race', 'ramps'), start: B.word('race', 'start'), finish: B.word('race', 'finish'),
  straight: B.line('straight'), dive: B.line('dive'), go: B.line('go'), race: B.word('go', 'race'),
  winner: B.word('result', 'winner'), named: B.word('result', 'cycloid'), last: B.word('result', 'last'),
  same: B.word('speed', 'same'), name: B.line('name'), twist: B.line('twist'),
  moment: B.word('taut', 'moment'), close: B.line('close'), balls: B.word('twist', 'balls'),
};
export const REVEAL_AT = t.close;           // the title swaps to the answer as the last line starts
// the one 3D moment: the payoff line, once the race and the tautochrone are over (and clear of every still)
export const MOMENT = { at: t.close + 0.3, dur: Math.min(2.8, END_AT - 0.5 - (t.close + 0.3)) };
const STAGGER = 0.15, APPEAR = 0.25;                                 // tautochrone balls pop in one after another
const LEAD = 2 * STAGGER + APPEAR + 0.15;                            // all three fully visible before release

// Slow-motion factors, chosen from the voice: the cycloid ball crosses the line just as "winner" is said, the straight
// ball has finished before "last", and the race starts after "race". Same idea for the tautochrone: the balls appear on
// "balls" and reach the bottom on "moment". Only these honest constant factors exist; if none fits the voice, rendering
// THIS reel stops with the numbers (rewrite the lines around the motion). Computed on first render, not at import, so a
// bad fit never breaks the bundle for other reels.
const FACTORS = [8, 6, 5, 4, 3];
const WIN_AT = t.winner - 0.1;
type Timing = { raceSlow: number; raceAt: number; tautSlow: number; tautAt: number; arrive: number; sfx: Sfx[] };
let timingCache: Timing | null = null;
const timing = (): Timing => {
  if (timingCache) return timingCache;
  const raceSlow = FACTORS.find(f => WIN_AT - D.race.cycloid.t * f >= t.race + 0.2 && WIN_AT + (D.race.straight.t - D.race.cycloid.t) * f <= t.last + 0.2);
  if (raceSlow === undefined) throw new Error(`brachistochrone: no slow-motion factor (${FACTORS.join('/')}×) fits the race: "race"→"winner" is ` +
    `${(WIN_AT - t.race).toFixed(2)} s, "winner"→"last" ${(t.last - WIN_AT).toFixed(2)} s. Rewrite the lines around the race.`);
  const tautSlow = FACTORS.find(f => t.moment - D.taut[0].t * f >= t.balls + LEAD);
  if (tautSlow === undefined) throw new Error(`brachistochrone: no slow-motion factor (${FACTORS.join('/')}×) fits the tautochrone: "balls"→"moment" is ` +
    `${(t.moment - t.balls).toFixed(2)} s, the slowest honest fit needs ${(LEAD + D.taut[0].t * FACTORS[FACTORS.length - 1]).toFixed(2)} s. Rewrite the twist/taut lines.`);
  const raceAt = WIN_AT - D.race.cycloid.t * raceSlow, tautAt = t.moment - D.taut[0].t * tautSlow, arrive = tautAt + D.taut[0].t * tautSlow;
  const sfx: Sfx[] = [
    { at: raceAt, kind: 'whoosh', volume: 0.2 },
    ...KS.map(k => ({ at: raceAt + D.race[k].t * raceSlow, kind: 'pop' as const, volume: 0.3 })),
    ...D.taut.map((_, i) => ({ at: t.balls + STAGGER * i, kind: 'tick' as const, volume: 0.25 })),
    { at: tautAt, kind: 'whoosh', volume: 0.2 },
    { at: arrive, kind: 'chime', volume: 0.3 },
  ];
  return (timingCache = { raceSlow, raceAt, tautSlow, tautAt, arrive, sfx }); };
const TAUT_COL = [C.blueL, C.violetL, C.text];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const { raceSlow: RACE_SLOW, raceAt: RACE_AT, tautSlow: TAUT_SLOW, tautAt: TAUT_AT, arrive: ARRIVE, sfx: SFX } = timing();
  const twistOut = exit(s, t.twist + 0.6, 0.6);                    // race things leave as the twist starts
  // the intro points at one ramp at a time: the others dim
  const onS = enter(s, t.straight, 0.3) * (1 - enter(s, t.dive, 0.3)), onD = enter(s, t.dive, 0.3) * (1 - enter(s, t.go, 0.3));
  const dim = (k: K) => 1 - 0.7 * Math.max(k !== 'straight' ? onS : 0, k !== 'dive' ? onD : 0);
  const raceT = (s - RACE_AT) / RACE_SLOW;                          // simulated seconds since release
  const at = (k: K) => sampleAt(D.race[k].samples, D.hz, raceT, D.race[k].t);
  const tautT = (s - TAUT_AT) / TAUT_SLOW;
  const ring = s >= ARRIVE ? enter(s, ARRIVE, 0.6) : 0;
  const boardIn = enter(s, t.straight, 0.4) * twistOut;
  const pulse = enter(s, t.same, 0.3) * (1 - enter(s, t.name, 0.4));
  const nameIn = enter(s, t.name + 0.2, 0.4) * (1 - enter(s, t.twist, 0.3));
  const flat = 1 - useMoment(MOMENT, END_AT);                     // 2D labels step aside while the camera swings

  return <TeachShell vo={vo} title="Which ramp is *fastest*?" reveal={{ at: REVEAL_AT, text: 'The fastest slide is a *cycloid*' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} moment={MOMENT} end={END_AT}>
        {/* the ramp being talked about is drawn as a lit block; after the twist the cycloid is the only ramp, so it stays */}
        <Solid pts={solid('straight')} color={COL.straight} depth={RAMP_DEPTH} opacity={0.7 * onS * twistOut} />
        <Solid pts={solid('dive')} color={COL.dive} depth={RAMP_DEPTH} opacity={0.7 * onD * twistOut} />
        <Solid pts={solid('cycloid')} color={COL.cycloid} depth={RAMP_DEPTH} opacity={0.7 * enter(s, t.twist, 0.6)} />
        {KS.map((k, i) => <Tube key={k} path={track(k, enter(s, t.ramps + 0.25 * i, 0.9))} r={TRACK_R} color={COL[k]}
          opacity={dim(k) * (k === 'cycloid' ? 1 : twistOut)} />)}
        {/* the straight ramp turns red when it's named last (a slightly fatter tube over the blue one) */}
        <Tube path={track('straight')} r={TRACK_R + 1} color={C.red} opacity={enter(s, t.last, 0.3) * twistOut} />
        {/* the race */}
        {KS.map(k => { const [x, y] = at(k); return <Ball key={k} at={[x, y, FRONT]} color={COL[k]} r={BALL_R}
          opacity={enter(s, t.start, 0.3) * dim(k) * twistOut} />; })}
        {/* the tautochrone: three balls, three heights, one arrival */}
        {D.taut.map((b, i) => { const [x, y] = sampleAt(b.samples, D.hz, tautT, b.t); return <Ball key={'t' + i} at={[x, y, FRONT]} color={TAUT_COL[i]} r={BALL_R}
          opacity={enter(s, t.balls + STAGGER * i, APPEAR) * (1 - enter(s, t.close + 0.6, 0.5))} />; })}
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: flat }}>
        <GlowDefs />
        {/* start and finish */}
        <circle cx={P.x(A[0])} cy={P.y(A[1])} r={26} fill="none" stroke={C.faint} strokeWidth={3} opacity={enter(s, t.start, 0.3)} />
        <circle cx={P.x(Bpt[0])} cy={P.y(Bpt[1])} r={26} fill="none" stroke={C.faint} strokeWidth={3} opacity={enter(s, t.finish, 0.3)} />
        <Label P={P} at={A} dx={30} dy={-44} size={32} color={C.muted} opacity={enter(s, t.start, 0.3) * twistOut}>start</Label>
        <Label P={P} at={Bpt} dx={-40} dy={-48} size={32} color={C.muted} opacity={enter(s, t.finish, 0.3) * twistOut}>finish</Label>
        {ring > 0 && ring < 1 && <circle cx={P.x(Bpt[0])} cy={P.y(Bpt[1])} r={20 + 90 * ring} fill="none" stroke={C.amber} strokeWidth={5} opacity={1 - ring} />}
      </svg>

      {/* the board: one row per ramp, live speed bar, stopwatch frozen at the finish */}
      {KS.map((k, i) => {
        const [, , v] = at(k); const done = raceT >= D.race[k].t; const running = Math.max(0, Math.min(raceT, D.race[k].t));
        const win = k === D.order[0] && s >= t.winner, loser = k === D.order[2] && s >= t.last;
        const name = k === 'cycloid' && s < t.named ? 'curve' : k;
        return <div key={k} style={{ position: 'absolute', left: 90, width: 900, top: 1172 + 54 * i, height: 50, transform: 'translateY(-50%)',
          display: 'flex', alignItems: 'center', gap: 18, padding: '0 14px', borderRadius: 14, fontFamily: FONT,
          opacity: boardIn * enter(s, [t.straight, t.dive, t.go][i], 0.35),
          background: win ? 'rgba(251,191,36,0.10)' : 'transparent', border: `2px solid ${win ? C.amber : 'transparent'}` }}>
          <div style={{ width: 22, height: 22, borderRadius: 11, background: '#fff', border: `5px solid ${COL[k]}`, flexShrink: 0 }} />
          <div style={{ width: 150, fontSize: 36, fontWeight: 700, color: COL[k] }}>{name}</div>
          <div style={{ flex: 1, height: 12, borderRadius: 6, background: C.grid, overflow: 'hidden' }}>
            <div style={{ width: `${(100 * v) / D.vmax}%`, height: '100%', background: COL[k], boxShadow: `0 0 ${20 * pulse}px ${COL[k]}` }} /></div>
          <div style={{ width: 150, textAlign: 'right', fontSize: 40, fontWeight: 800, fontVariantNumeric: 'tabular-nums',
            color: loser ? C.red : win ? C.amber : done ? C.text : C.muted, opacity: s >= RACE_AT - 0.3 ? 1 : 0 }}>
            {done ? D.race[k].label : `${running.toFixed(2)} s`}</div>
        </div>; })}

      {/* the name */}
      <div style={{ position: 'absolute', left: 300, width: 680, top: 470, opacity: nameIn, fontFamily: FONT, textAlign: 'center',
        transform: `scale(${0.96 + 0.04 * nameIn})` }}>
        <div style={{ fontSize: 34, fontWeight: 600, color: C.muted }}>{`${D.facts.who} · ${D.facts.year}`}</div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6 }}>
          {D.facts.split.map(([part, meaning], i) => <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: -1.5, color: i ? C.violetL : C.amber }}>{part}</div>
            <div style={{ fontSize: 34, fontWeight: 600, color: C.textSoft, opacity: enter(s, t.name + 1.2 + 0.4 * i, 0.4) }}>{meaning}</div>
          </div>)}
        </div>
      </div>

      {/* tautochrone readout */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1210, textAlign: 'center', fontFamily: FONT, fontSize: 52, fontWeight: 800,
        color: C.amber, transform: 'translateY(-50%)', opacity: enter(s, ARRIVE, 0.3) * flat }}>{`all three: ${D.tautLabel}`}</div>

      <SpeedTag slow={RACE_SLOW} x={1000} y={456} opacity={enter(s, RACE_AT - 0.4, 0.3) * twistOut * (1 - nameIn)} />
      <SpeedTag slow={TAUT_SLOW} x={1000} y={456} opacity={enter(s, TAUT_AT - 0.5, 0.3) * (1 - enter(s, t.close, 0.4))} />
    </AbsoluteFill>
  </TeachShell>; };
