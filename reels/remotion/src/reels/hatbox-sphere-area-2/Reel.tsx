// hatbox-sphere-area-2 — "Which has more area, the ball or its can?": the guess says the label; one slice at the same
// height on both shows a ring 4/5 as big on a strip 5/4 as wide, so the areas match, at every height, and stacked both
// are 4πr². A 3D topic (topics.json visual "3d"): orbit camera, no MOMENT. Every vertex and label comes from data.json
// (compute.py); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, Stage3D, Surface, TeachShell, Tube, beats, enter, exit, lerp, move, orbitCam, plane } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 160);
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  ask: B.line('ask'), label: B.word('ask', 'label'), wrong: B.line('wrong'), slice: B.line('slice'), rings: B.word('slice', 'rings'),
  ring: B.line('ring'), fifths: B.word('ring', 'fifths'), strip: B.line('strip'), quarters: B.word('strip', 'quarters'),
  cancel: B.line('cancel'), one: B.word('cancel', 'one'), any: B.line('any'), always: B.word('any', 'always'),
  stack: B.line('stack'), four: B.word('stack', 'four'), close: B.line('close'),
};
export const REVEAL_AT = t.close;

const BALL = D.ball as V3[][], CAN = D.can as V3[][], BP = D.ballP as V3[][], CP = D.canP as V3[][];
const ROWS = D.rows, K = D.K, MAIN = D.main, LAST = ROWS - 1 - K;
const READS = D.reads as { ring: string; strip: string; product: string }[];

// where the slice is (its top row): MAIN until "any", then down, up past MAIN and back to MAIN
const sliceAt = (s: number) => {
  const d = Math.max(2, t.stack - t.any - 0.3), u = (s - t.any - 0.1) / d;
  if (u <= 0) return MAIN;
  const k = Math.min(1, u);
  const path = [MAIN, LAST - 8, 4, MAIN];               // rows: low on the ball, near the top, home
  const seg = Math.min(2, Math.floor(k * 3)), f = move(k * 3 - seg, 0, 1);
  return Math.round(lerp(path[seg], path[seg + 1], f)); };

const camFn = (s: number): Cam => {
  const side = move(s, t.strip, 1.0) - move(s, t.cancel + 0.4, 1.0);
  return orbitCam({ az: -0.35 + 0.03 * s, el: lerp(0.5, 0.06, side), fov: 30, framing: lerp(6.7, 6.2, side), target: [0, lerp(-0.95, -0.85, side), 0] }); };

const SFX: Sfx[] = [
  { at: t.rings, kind: 'tick', volume: 0.25 },
  { at: t.one, kind: 'pop', volume: 0.3 },
  { at: t.four, kind: 'chime', volume: 0.28 },
];

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const a = sliceAt(s);
  const sliceIn = enter(s, t.slice + 0.2, 0.4) * exit(s, t.stack + 0.4, 0.4);
  const canO = 0.3 + 0.25 * (enter(s, t.label, 0.3) - enter(s, t.slice, 0.4));
  const paintK = move(s, t.stack + 0.2, Math.max(1.5, t.four - t.stack));
  const pr = Math.round(paintK * (ROWS - 1));
  const radIn = enter(s, t.ring + 0.2, 0.4) * exit(s, t.any + 0.2, 0.4);
  // 2D readouts
  const wrongIn = enter(s, t.wrong, 0.3) * exit(s, t.slice + 0.2, 0.3);
  const readRing = s < t.any ? D.labels.ring : READS[a].ring, readStrip = s < t.any ? D.labels.strip : READS[a].strip;
  const ringIn = enter(s, t.fifths, 0.3) * exit(s, t.stack + 0.2, 0.3);
  const stripIn = enter(s, t.quarters, 0.3) * exit(s, t.stack + 0.2, 0.3);
  const prodIn = enter(s, t.one, 0.3) * exit(s, t.any + 0.3, 0.3);
  const areaIn = enter(s, t.four, 0.4);
  const row = (text: string, color: string, o: number, top: number) => <div style={{ position: 'absolute', left: 0, right: 0, top,
    textAlign: 'center', fontFamily: FONT, fontSize: 42, fontWeight: 800, color, opacity: o }}>{text}</div>;

  return <TeachShell vo={vo} title="Which has more *area*, the ball or its label?" reveal={{ at: REVEAL_AT, text: 'Same *area*, slice by slice' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} cam={camFn}>
        <Surface grid={BALL} color={C.blueL} opacity={enter(s, 0.15, 0.5)} />
        {sliceIn > 0 && <>
          <Surface grid={BP.slice(a, a + K + 1)} color={C.amber} />
          <Surface grid={CP.slice(a, a + K + 1)} color={C.amber} opacity={Math.min(0.999, sliceIn)} />
        </>}
        {pr > 0 && <>
          <Surface grid={BP.slice(0, pr + 1)} color={C.amber} />
          <Surface grid={CP.slice(0, pr + 1)} color={C.amber} opacity={0.75} />
        </>}
        <Tube path={D.radBall as V3[]} r={8} color={C.amber} opacity={radIn} />
        <Tube path={D.radCan as V3[]} r={5} color={C.violetL} opacity={radIn} />
        <Tube path={D.rim as V3[]} r={5} color={C.violetL} opacity={enter(s, 0.4, 0.5)} />
        <Tube path={D.rimB as V3[]} r={5} color={C.violetL} opacity={enter(s, 0.4, 0.5)} />
        <Surface grid={CAN} color={C.violetL} opacity={canO * enter(s, 0.4, 0.5)} />
      </Stage3D>
      {row(D.labels.guess, C.red, wrongIn, 1230)}
      {row(readRing, C.amber, ringIn * (1 - areaIn), 1174)}
      {row(readStrip, C.amber, stripIn * (1 - areaIn), 1218)}
      {row(D.labels.product, C.green, prodIn, 1262)}
      {row(D.labels.area, C.amber, areaIn, 1230)}
    </AbsoluteFill>
  </TeachShell>; };
