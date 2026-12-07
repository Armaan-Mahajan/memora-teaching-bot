// solenoid-field — "Where's a coil's field strongest?": a probe reads the field in the middle of a coil and then close to
// the wire: the same number. Arrows fill the middle, all parallel and nearly the same length; just outside the wire the
// field is too small to draw. The rule: B = μ₀nI. A 3D topic (topics.json visual "3d"): an orbit camera, no MOMENT.
// Every vertex, arrow and reading comes from data.json (Biot–Savart in compute.py); every beat comes from the voice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Arrow3D, Ball, C, FONT, Stage3D, TeachShell, Tex, Tube, beats, camAt, enter, exit, lerp, move, orbitCam, plane, project } from '../../kit';
import type { Cam, Sfx, V3, Vo } from '../../kit';
import voJson from './vo.json';
import D from './data.json';

const vo = voJson as unknown as Vo;
const B = beats(vo);
const P = plane(540, 835, 62);              // only the unit matters here: px sizes → world units (cm)
export const END_AT = B.end + 1.4;
export const DURATION = END_AT + 2.8;

const t = {
  hook: B.line('hook'), coil: B.word('hook', 'coil'), guess: B.line('guess'), mid: B.line('mid'), probe: B.word('mid', 'probe'),
  midVal: B.word('mid', 'one'), wall: B.line('wall'), slide: B.word('wall', 'slide'), wallEnd: B.lineEnd('wall'),
  same: B.line('same'), arrows: B.line('arrows'), fill: B.word('arrows', 'arrows'), out: B.line('out'), pull: B.word('out', 'pull'),
  outEnd: B.lineEnd('out'), tiny: B.line('tiny'), rule: B.line('rule'),
};
export const REVEAL_AT = t.arrows;          // the title swaps to the answer as the arrows fill the coil

type Pt = { at: number[]; txt: string; arrow: { from: number[]; to: number[] } };
const PR = D.probes as Record<'mid' | 'wall' | 'out', Pt>;
const v3 = (a: number[]): V3 => [a[0], a[1], a[2]];
const HELIX = (D.helix as number[][]).map(v3);
const ARROWS = (D.arrows as { from: number[]; to: number[]; r: number }[])
  .map((a, i) => ({ ...a, i, d: Math.hypot((a.from[0] + a.to[0]) / 2, (a.from[1] + a.to[1]) / 2) }))
  .sort((a, b) => a.d - b.d);
const WIRE_R = 3.5, PROBE_R = 19, ARROW_W = 30;   // px

// the camera: the whole coil, closing in on the probe for the readings, back out for the rule; a slow orbit throughout
const camFn = (s: number): Cam => {
  const zin = move(s, t.mid - 0.3, 1.1) - move(s, t.rule - 0.2, 1.4);
  return orbitCam({ az: -0.34 + 0.011 * s, el: 0.26, fov: 32, framing: lerp(25, 15.5, zin),
    target: [lerp(0, -0.4, zin), lerp(0, 0.9, zin), 0] }); };

// the probe: the middle on "probe", out towards the wire on "slide", away on "arrows"; back at the wall on "out" and
// pulled past the wire on "pull" (it slips between two turns: compute.py puts it half a pitch from one)
const lerp3 = (a: number[], b: number[], k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const probeAt = (s: number): V3 => s < t.out - 0.2
  ? lerp3(PR.mid.at, PR.wall.at, move(s, t.slide, Math.max(0.6, t.wallEnd - t.slide - 0.1)))
  : lerp3(PR.wall.at, PR.out.at, move(s, t.pull, Math.max(0.6, t.outEnd - t.pull - 0.1)));

const SFX: Sfx[] = [
  { at: t.probe, kind: 'tick', volume: 0.25 },
  { at: t.same, kind: 'pop', volume: 0.3 },
  { at: t.rule + 0.3, kind: 'chime', volume: 0.3 },
];

const Pill: React.FC<{ x: number; y: number; color: string; opacity: number; children: React.ReactNode }> = ({ x, y, color, opacity, children }) =>
  <div style={{ position: 'absolute', left: x - 160, width: 320, top: y, display: 'flex', justifyContent: 'center', opacity }}>
    <div style={{ padding: '6px 18px', borderRadius: 16, background: 'rgba(0,0,0,0.78)', fontFamily: FONT, fontSize: 44, fontWeight: 800, color }}>{children}</div>
  </div>;

export const Reel: React.FC = () => {
  const { fps } = useVideoConfig(); const s = useCurrentFrame() / fps;
  const c = camAt(P, camFn, s);
  // the coil winds itself on during the hook
  const wound = Math.max(2, Math.ceil(HELIX.length * move(s, 0.1, Math.max(1, t.coil + 0.4))));
  const wire = HELIX.slice(0, wound);
  // the wire thins out while we read the inside, so the probe and the arrows show through it
  const see = lerp(1, 0.4, move(s, t.probe - 0.3, 0.6) - move(s, t.rule, 0.6));
  // the probe and its arrow (only while it's at rest on a reading)
  const probe = probeAt(s);
  const probeIn = enter(s, t.probe - 0.2, 0.3) * exit(s, t.arrows + 0.3, 0.4) + enter(s, t.out, 0.3) * exit(s, t.rule + 0.3, 0.4);
  const midArrow = enter(s, t.midVal - 0.2, 0.3) * exit(s, t.slide, 0.3);
  const wallArrow = enter(s, t.wallEnd - 0.1, 0.3) * exit(s, t.arrows + 0.3, 0.4);
  // the arrows: from the middle outwards; dimmed while the probe is outside, back for the rule
  const field = (k: number) => enter(s, t.fill - 0.1 + 0.025 * k, 0.3) * lerp(1, 0.25, move(s, t.out, 0.5) - move(s, t.rule, 0.5));
  // 2D: readings pinned to the probe and the marker it leaves in the middle
  const [mx, my] = project(c, v3(PR.mid.at)), [px, py] = project(c, probe), [wx, wy] = project(c, v3(PR.wall.at));
  const midTxt = enter(s, t.midVal - 0.1, 0.3) * exit(s, t.arrows + 0.3, 0.4);
  const marker = enter(s, t.slide, 0.3) * exit(s, t.arrows + 0.3, 0.4);
  const wallTxt = enter(s, t.same - 0.15, 0.3) * exit(s, t.arrows + 0.3, 0.4);
  const outTxt = enter(s, t.tiny - 0.15, 0.3) * exit(s, t.rule + 0.3, 0.4);
  const guess = enter(s, t.guess + 0.2, 0.3) * exit(s, t.mid + 0.2, 0.3);
  const spec = enter(s, t.coil, 0.4) * exit(s, t.mid, 0.4);
  const rule = enter(s, t.rule + 0.2, 0.4);

  return <TeachShell vo={vo} title="Where's a coil's field *strongest*?" reveal={{ at: REVEAL_AT, text: 'Inside a coil, the field is *straight and even*' }} endAt={END_AT} sfx={SFX}>
    <AbsoluteFill>
      <Stage3D P={P} cam={camFn}>
        <Tube path={wire} r={WIRE_R} color={C.violetL} opacity={see} />
        {ARROWS.map((a, k) => <Arrow3D key={a.i} from={[a.from[0], a.from[1]]} to={[a.to[0], a.to[1]]} color={C.blueL} width={ARROW_W} depth={18} opacity={field(k)} />)}
        <Ball at={probe} r={PROBE_R} color={C.text} opacity={probeIn} />
        <Ball at={v3(PR.mid.at)} r={PROBE_R} color={C.violetL} opacity={marker} />
        <Arrow3D from={[PR.mid.arrow.from[0], PR.mid.arrow.from[1]]} to={[PR.mid.arrow.to[0], PR.mid.arrow.to[1]]} color={C.amber} width={ARROW_W} depth={22} opacity={midArrow} />
        <Arrow3D from={[PR.wall.arrow.from[0], PR.wall.arrow.from[1]]} to={[PR.wall.arrow.to[0], PR.wall.arrow.to[1]]} color={C.amber} width={ARROW_W} depth={22} opacity={wallArrow} />
        <Arrow3D from={[PR.out.arrow.from[0], PR.out.arrow.from[1]]} to={[PR.out.arrow.to[0], PR.out.arrow.to[1]]} color={C.amber} width={ARROW_W} depth={22} opacity={outTxt} />
      </Stage3D>
      {/* the guess, said out loud: red, gone once the probe reads the middle */}
      <Pill x={wx - 40} y={wy - 120} color={C.red} opacity={guess}>strongest?</Pill>
      <Pill x={mx + 30} y={my + 50} color={C.red} opacity={guess}>weaker?</Pill>
      {/* readings: the middle (amber while the probe is there, violet once it's a marker), the wall, outside */}
      <Pill x={mx + 30} y={my + 50} color={marker > 0.5 ? C.violetL : C.amber} opacity={midTxt}>{PR.mid.txt} mT</Pill>
      <Pill x={wx - 40} y={wy - 120} color={C.amber} opacity={wallTxt}>{PR.wall.txt} mT</Pill>
      <Pill x={px - 40} y={py - 120} color={C.amber} opacity={outTxt}>{PR.out.txt} mT</Pill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1236, textAlign: 'center', fontFamily: FONT, fontSize: 40, fontWeight: 700,
        color: C.textSoft, opacity: spec }}>{`${D.N} turns · ${D.Lcm} cm · ${D.I} A`}</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1150, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: rule }}>
        <div style={{ padding: '6px 30px', borderRadius: 20, background: 'rgba(0,0,0,0.85)', border: `2px solid ${C.line}` }}>
          <Tex tex={String.raw`B \approx \mu_0\, n\, I`} color={C.amber} size={72} /></div>
        <div style={{ marginTop: 8, fontFamily: FONT, fontSize: 34, fontWeight: 700, color: C.textSoft }}>{`n = ${D.n} turns per metre · I = ${D.I} A`}</div>
      </div>
    </AbsoluteFill>
  </TeachShell>; };
