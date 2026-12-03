// brachistochrone — "Which ramp is fastest?": three frictionless ramps race from A to B; the cycloid wins, and any ball
// released on the cycloid reaches the bottom at the same moment (the tautochrone).
// Every position and time comes from data.json (simulated and checked by compute.py); every beat comes from the voice.
// Slow motion is honest: one constant factor per sequence, shown on screen with <SpeedTag>.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, Dot, FONT, GlowDefs, Label, Path, SpeedTag, TeachShell, beats, enter, exit, plane, sampleAt } from '../../kit';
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

const t = {
  ramps: B.word('race', 'ramps'), start: B.word('race', 'start'), finish: B.word('race', 'finish'),
  straight: B.line('straight'), dive: B.line('dive'), go: B.line('go'), race: B.word('go', 'race'),
  winner: B.word('result', 'winner'), named: B.word('result', 'cycloid'), last: B.word('result', 'last'),
  same: B.word('speed', 'same'), name: B.line('name'), twist: B.line('twist'), anywhere: B.word('twist', 'anywhere'),
  moment: B.word('taut', 'moment'), close: B.line('close'),
};

// Slow-motion factors, chosen from the voice: the cycloid ball crosses the line just as "winner" is said, the straight
// ball has finished before "last", and the race starts after "race". Same idea for the tautochrone: the balls reach the
// bottom on "moment". If no honest factor fits the voice, the render stops (rewrite the lines around the race).
const pick = (ok: (f: number) => boolean, what: string) => {
  const f = [8, 6, 5, 4].find(ok); if (f === undefined) throw new Error(`brachistochrone: ${what}`); return f; };
const WIN_AT = t.winner - 0.1;
const RACE_SLOW = pick(f => WIN_AT - D.race.cycloid.t * f >= t.race + 0.2 && WIN_AT + (D.race.straight.t - D.race.cycloid.t) * f <= t.last + 0.2,
  'no slow-motion factor fits: the race must start after "race", the cycloid finish on "winner", the straight ball before "last"');
const RACE_AT = WIN_AT - D.race.cycloid.t * RACE_SLOW;
const TAUT_SLOW = pick(f => t.moment - D.taut[0].t * f >= t.anywhere + 0.8,
  'no slow-motion factor fits: the balls must appear on "anywhere" before they are released');
const TAUT_AT = t.moment - D.taut[0].t * TAUT_SLOW;
const finishAt = (k: K) => RACE_AT + D.race[k].t * RACE_SLOW;
const ARRIVE = TAUT_AT + D.taut[0].t * TAUT_SLOW;

const SFX: Sfx[] = [
  { at: RACE_AT, kind: 'whoosh', volume: 0.2 },
  ...KS.map(k => ({ at: finishAt(k), kind: 'pop' as const, volume: 0.3 })),
  ...D.taut.map((_, i) => ({ at: t.anywhere + 0.25 * i, kind: 'tick' as const, volume: 0.25 })),
  { at: TAUT_AT, kind: 'whoosh', volume: 0.2 },
  { at: ARRIVE, kind: 'chime', volume: 0.3 },
];
const TAUT_COL = [C.blueL, C.violetL, C.text];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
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

  return <TeachShell vo={vo} title="Which ramp is *fastest*?" reveal={{ at: t.close, text: 'The fastest slide is a *cycloid*' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <GlowDefs />
        {KS.map((k, i) => <Path key={k} P={P} pts={D.tracks[k]} color={COL[k]} width={7}
          reveal={enter(s, t.ramps + 0.25 * i, 0.9)} opacity={dim(k) * (k === 'cycloid' ? 1 : twistOut)} />)}
        {/* the straight ramp turns red when it's named last */}
        <Path P={P} pts={D.tracks.straight} color={C.red} width={7} opacity={enter(s, t.last, 0.3) * twistOut} />
        {/* start and finish */}
        <circle cx={P.x(A[0])} cy={P.y(A[1])} r={26} fill="none" stroke={C.faint} strokeWidth={3} opacity={enter(s, t.start, 0.3)} />
        <circle cx={P.x(Bpt[0])} cy={P.y(Bpt[1])} r={26} fill="none" stroke={C.faint} strokeWidth={3} opacity={enter(s, t.finish, 0.3)} />
        <Label P={P} at={A} dx={30} dy={-44} size={32} color={C.muted} opacity={enter(s, t.start, 0.3) * twistOut}>start</Label>
        <Label P={P} at={Bpt} dx={-40} dy={-48} size={32} color={C.muted} opacity={enter(s, t.finish, 0.3) * twistOut}>finish</Label>
        {/* the race */}
        {KS.map(k => { const [x, y] = at(k); return <Dot key={k} P={P} at={[x, y]} color={COL[k]} r={15}
          opacity={enter(s, t.start, 0.3) * dim(k) * twistOut} />; })}
        {/* the tautochrone: three balls, three heights, one arrival */}
        {D.taut.map((b, i) => { const [x, y] = sampleAt(b.samples, D.hz, tautT, b.t); return <Dot key={'t' + i} P={P} at={[x, y]} color={TAUT_COL[i]} r={15}
          opacity={enter(s, t.anywhere + 0.25 * i, 0.25) * (1 - enter(s, t.close + 0.6, 0.5))} />; })}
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
        color: C.amber, transform: 'translateY(-50%)', opacity: enter(s, ARRIVE, 0.3) }}>{`all three: ${D.tautLabel}`}</div>

      <SpeedTag slow={RACE_SLOW} x={1000} y={456} opacity={enter(s, RACE_AT - 0.4, 0.3) * twistOut * (1 - nameIn)} />
      <SpeedTag slow={TAUT_SLOW} x={1000} y={456} opacity={enter(s, TAUT_AT - 0.5, 0.3) * (1 - enter(s, t.close, 0.4))} />
    </AbsoluteFill>
  </TeachShell>; };
