// hyperboloid-lines-2: "Every stick in this curvy tower is straight". Upright sticks between two rings; twist the top ring and a
// waist appears; from above each stick is a chord whose middle is nearest the centre; a second set leans the other way.
// A 3D topic: orbit camera, no MOMENT. Every point comes from data.json (compute.py), every beat from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Ball, C, Halo, SERIF, Stage3D, Surface, TeachShell, Tube, beats, coldOpen, enter, lerp, move, orbitCam, plane } from '../../kit';
import type { Cam, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 925, 205);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

type Stick = [V3, V3];
type Stage = { sticks: Stick[]; waist: number; label: string; top: V3[]; bottom: V3[]; mid: V3[] };
const STAGES = D.stages as unknown as Stage[];
const LAST = STAGES[STAGES.length - 1];
const SECOND = D.second as unknown as Stick[];

const t = {
  ask: B.line('ask'), twist: B.line('twist'), pulls: B.word('twist', 'pulls'), above: B.line('above'), cuts: B.word('above', 'cuts'),
  middle: B.line('middle'), waist: B.word('middle', 'waist'), other: B.line('other'), second: B.word('other', 'second'),
  payoff: B.line('payoff'), name: B.word('payoff', 'hyperboloid'),
};
export const REVEAL_AT = t.payoff;
export const COLD_OPEN = coldOpen(vo, t.name);

const TWIST_DUR = t.above - 0.5 - t.twist;
const twistK = (s: number) => move(s, t.twist + 0.2, TWIST_DUR);
const topK = (s: number) => move(s, t.above, 1.3) - move(s, t.other - 0.1, 1.2);

const camFn = (s: number): Cam => {
  const k = topK(s), tw = twistK(s);
  const framing = lerp(lerp(7.2, 5.95, tw), 5.4, k);
  // the canvas centre is y 835, the stage's is y 925: aim that much above the tower's middle (or behind it, from above)
  const up = (90 / 990) * framing;
  return orbitCam({ az: 0.3 + 0.05 * s, el: lerp(0.24, 1.565, k), fov: lerp(20, 3, k), framing,
    target: [-up * Math.sin(0.3 + 0.05 * s) * k, up * (1 - k), -up * Math.cos(0.3 + 0.05 * s) * k] }); };

const Tag: React.FC<{ name: string; value: string; color: string; opacity: number; style: React.CSSProperties }> = ({ name, value, color, opacity, style }) =>
  <div style={{ position: 'absolute', opacity, textShadow: '0 2px 18px rgba(3,6,16,0.95)', ...style }}>
    <div style={{ fontFamily: SERIF, fontSize: 28, letterSpacing: 3, textTransform: 'uppercase', color: C.muted }}>{name}</div>
    <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.1, color }}>{value}</div>
  </div>;

const Scene: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const st = STAGES[Math.round(twistK(s) * (STAGES.length - 1))];
  const k = topK(s);
  const pickOn = enter(s, t.above + 0.5, 0.5) * (1 - enter(s, t.other, 0.4));
  const midOn = enter(s, t.middle, 0.35) * (1 - enter(s, t.other, 0.4));
  const pay = enter(s, t.payoff, 0.6);
  const top = LAST.sticks[D.pick];
  const side = 1 - enter(s, t.above, 0.4) + enter(s, t.other + 0.7, 0.5);
  const corner = enter(s, t.above + 0.9, 0.4) * (1 - enter(s, t.other, 0.4));
  return <AbsoluteFill>
    <Halo x={540} y={925} r={520} opacity={0.75 * pay} />
    <Stage3D P={P} cam={camFn}>
      {st.sticks.map((p, i) => i === D.pick && pickOn > 0.01 ? null :
        <Tube key={i} path={p} r={9} color={C.blueL} opacity={1 - 0.62 * pickOn} />)}
      {SECOND.map((p, i) => { const g = move(s, t.second - 0.1 + 0.03 * i, 0.9);
        return g > 0.01 ? <Tube key={i} path={[p[0], [0, 1, 2].map(j => lerp(p[0][j], p[1][j], g)) as V3]} r={9} color={C.violetL} /> : null; })}
      <Tube path={st.top} r={16} color={C.text} />
      <Tube path={st.bottom} r={16} color={C.text} opacity={1 - 0.6 * pickOn} />
      <Tube path={st.mid} r={11} color={C.amber} />
      {pay > 0.01 && <Surface grid={D.surface as unknown as V3[][]} color={C.blue} opacity={0.22 * pay} />}
      {pickOn > 0.01 && <Tube path={top} r={17} color={C.amber} />}
      {midOn > 0.01 && <>
        <Tube path={[D.centre as V3, D.mid as V3]} r={11} color={C.text} opacity={midOn} />
        <Ball at={D.centre as V3} r={20} color={C.text} opacity={midOn} />
        <Ball at={D.mid as V3} r={32} color={C.amber} opacity={midOn} />
      </>}
    </Stage3D>
    <Tag name="ring" value={D.labels.ring} color={C.text} opacity={side * (1 - k)} style={{ left: 60, top: 880 }} />
    <Tag name="middle" value={st.label} color={C.amber} opacity={side * (1 - k)} style={{ right: 60, top: 880, textAlign: 'right' }} />
    <Tag name="ring" value={D.labels.ring} color={C.text} opacity={corner} style={{ left: 60, top: 1210 }} />
    <Tag name="middle" value={st.label} color={C.amber} opacity={corner * enter(s, t.waist - 0.2, 0.3)} style={{ right: 60, top: 1210, textAlign: 'right' }} />
  </AbsoluteFill>; };

export const Reel: React.FC = () =>
  <TeachShell vo={vo} script={S} reveal={{ at: REVEAL_AT }} endAt={END_AT} coldOpen={COLD_OPEN}
    sfx={[{ at: t.twist + 0.2, kind: 'whoosh', volume: 0.16 }, { at: t.middle, kind: 'tick', volume: 0.25 },
      { at: t.second, kind: 'whoosh', volume: 0.16 }, { at: t.name, kind: 'chime' }]}>
    <Scene />
  </TeachShell>;
