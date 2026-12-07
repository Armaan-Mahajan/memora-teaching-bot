// Everything around the diagram: the hook title, word-timed captions, the corner mark, the end card, and the shell that
// puts them together. Scene code only draws the diagram.
import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, Img, Sequence, getInputProps, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BAND, C, FONT, GRAD, SAFE, TYPE } from './tokens';
import { enter, easeOut } from './motion';
import type { StillProps, Vo, Window, Word } from './types';
import { MusicBed } from './Music';

// Shell animation timings, in one place: the components below use them, and shellWindows() reports them to the still
// tools so no carousel slide, image or thumbnail lands mid-change.
export const TITLE_SWAP = 0.35;        // the hook title cross-fades to the answer over this long after `reveal.at`
export const END_FADE = 0.4;           // the stage fades out over this long before `endAt`
export const END_CARD_IN = 0.8;        // the end card's logo, line and address finish arriving this long after `endAt`
/** Cover/thumbnail title centre (y): inside Instagram's 3:4 grid crop of the 9:16 frame (y 240…1680). */
export const THUMB_TITLE_Y = 330;
export const shellWindows = (revealAt: number | null, endAt: number, moment: { at: number; dur: number } | null = null): Window[] => [
  ...(revealAt === null ? [] : [{ kind: 'title' as const, from: revealAt - 0.05, to: revealAt + TITLE_SWAP + 0.05 }]),
  ...(moment === null ? [] : [{ kind: 'moment' as const, from: moment.at - 0.05, to: Math.min(moment.at + moment.dur, endAt) + 0.05 }]),
  { kind: 'end', from: endAt - END_FADE - 0.05, to: endAt + END_CARD_IN + 0.05 }];

const HL: Record<NonNullable<Word['hl']>, string> = { accent: C.amber, brand: C.violetL, wrong: C.red };

/** Light markup for on-screen text: *word* = accent (amber), _word_ = brand (violet), ~word~ = wrong (red). */
export const parseMarkup = (s: string): { t: string; hl?: Word['hl'] }[] => {
  const out: { t: string; hl?: Word['hl'] }[] = []; const re = /\*([^*]+)\*|_([^_]+)_|~([^~]+)~|([^*_~]+)/g; let m;
  while ((m = re.exec(s))) out.push(m[1] ? { t: m[1], hl: 'accent' } : m[2] ? { t: m[2], hl: 'brand' } : m[3] ? { t: m[3], hl: 'wrong' } : { t: m[4] });
  return out; };
const Marked: React.FC<{ s: string }> = ({ s }) => <>{parseMarkup(s).map((p, i) => <span key={i} style={{ color: p.hl ? HL[p.hl] : undefined }}>{p.t}</span>)}</>;

/** The hook question, held at the top for the whole reel; `reveal` swaps in the answer/name at the end. */
export const Title: React.FC<{ text: string; reveal?: { at: number; text: string } }> = ({ text, reveal: revealProp }) => {
  let reveal = revealProp;
  const t = useCurrentFrame() / useVideoConfig().fps; const thumb = !!(getInputProps() as StillProps).thumb;
  if (thumb) reveal = undefined;                                   // a cover never gives the answer away
  const swap = reveal ? easeOut((t - reveal.at) / TITLE_SWAP) : 0;
  const style: React.CSSProperties = { position: 'absolute', left: SAFE.left, right: SAFE.left, top: thumb ? THUMB_TITLE_Y : BAND.title, textAlign: 'center',
    fontSize: TYPE.title, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.12, color: C.text, transform: 'translateY(-50%)' };
  return <>
    {/* On a cover the title sits lower (THUMB_TITLE_Y), over the top of the stage: a short black scrim keeps it legible
        when the subject fills the band right up to its top edge (FORMAT.md "Fill the frame"). */}
    {thumb && <div style={{ position: 'absolute', left: 0, right: 0, top: THUMB_TITLE_Y - 110, height: 260,
      background: 'linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.85) 60%, rgba(0,0,0,0) 100%)' }} />}
    <div style={{ ...style, opacity: 1 - swap }}><Marked s={text} /></div>
    {reveal && swap > 0 && <div style={{ ...style, opacity: swap, transform: `translateY(-50%) scale(${0.96 + 0.04 * swap})` }}><Marked s={reveal.text} /></div>}
  </>; };

type Phrase = { words: Word[]; s: number; e: number };
const phrasesOf = (vo: Vo): Phrase[] => { const out: Phrase[] = [];
  for (const L of vo.lines) { let cur: Word[] = [];
    const flush = () => { if (cur.length) out.push({ words: cur, s: cur[0].s - 0.04, e: cur[cur.length - 1].e + 0.3 }); cur = []; };
    for (const w of L.words) { cur.push(w); if (/[.,:;!?]$/.test(w.w) || cur.length >= 4) flush(); } flush(); }
  out.forEach((p, i) => { const n = out[i + 1]; if (n && p.e > n.s) p.e = n.s; }); return out; };

/** One short phrase at a time under the diagram (≤ 4 words), keywords in their highlight color. Readable with the sound off. */
export const Captions: React.FC<{ vo: Vo; y?: number }> = ({ vo, y = BAND.caption }) => {
  const phrases = useMemo(() => phrasesOf(vo), [vo]); const t = useCurrentFrame() / useVideoConfig().fps;
  const { slide, thumb, nocap } = getInputProps() as StillProps;
  if (thumb || nocap) return null;
  if (slide) { const L = vo.lines.find(l => l.id === slide.line); if (!L) throw new Error(`no line "${slide.line}"`);
    return <div style={{ position: 'absolute', top: y, left: SAFE.left, right: SAFE.left, textAlign: 'center', transform: 'translateY(-50%)',
      fontSize: TYPE.caption * 0.8, fontWeight: 800, letterSpacing: -1, lineHeight: 1.15, color: C.text }}>
      {L.words.map((w, i) => <span key={i} style={{ color: w.hl ? HL[w.hl] : undefined }}>{w.w}{i < L.words.length - 1 ? ' ' : ''}</span>)}</div>; }
  const p = phrases.find(p => t >= p.s && t < p.e); if (!p) return null; const k = enter(t, p.s, 0.12);
  return <div style={{ position: 'absolute', top: y, left: SAFE.left, right: SAFE.left, textAlign: 'center', opacity: k,
    transform: `translateY(-50%) scale(${0.95 + 0.05 * k})`, fontSize: TYPE.caption, fontWeight: 800, letterSpacing: -1.2, color: C.text }}>
    {p.words.map((w, i) => <span key={i} style={{ color: w.hl ? HL[w.hl] : undefined }}>{w.w}{i < p.words.length - 1 ? ' ' : ''}</span>)}</div>; };

/** Small Memora mark in the lower-left corner, inside Instagram's safe area, for the whole teaching part. */
export const CornerMark: React.FC<{ until: number }> = ({ until }) => {
  const t = useCurrentFrame() / useVideoConfig().fps; const o = 0.72 * enter(t, 0.3, 0.5) * (1 - enter(t, until - 0.2, 0.3));
  const slide = !!(getInputProps() as StillProps).slide;   // stills are cropped to y 200…1550: sit inside that
  return <div style={{ position: 'absolute', left: SAFE.left, top: slide ? BAND.mark - 30 : BAND.mark, display: 'flex', alignItems: 'center', gap: 12, opacity: o,
    fontSize: 32, fontWeight: 600, color: C.textSoft }}><Img src={staticFile('logo.png')} style={{ width: 40, height: 40 }} />Memora</div>; };

/** The closing card: logo, the one line, the site. Starts at `at` (s), lasts to the end of the reel. */
export const EndCard: React.FC<{ at: number; line?: string }> = ({ at, line = 'Learn it. Then actually remember it.' }) => {
  const t = useCurrentFrame() / useVideoConfig().fps; if (t < at) return null; const k = enter(t, at, 0.45), k2 = enter(t, at + END_CARD_IN - 0.45, 0.45);
  return <AbsoluteFill style={{ background: `rgba(0,0,0,${0.92 * k})`, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34 }}>
    <div style={{ opacity: k, transform: `scale(${0.9 + 0.1 * k})`, display: 'flex', alignItems: 'center', gap: 26, fontSize: 92, fontWeight: 700, color: C.text, letterSpacing: -2 }}>
      <Img src={staticFile('logo.png')} style={{ width: 112, height: 112 }} />Memora</div>
    <div style={{ opacity: k2, fontSize: 48, fontWeight: 600, color: C.textSoft, letterSpacing: -0.6 }}>{line}</div>
    <div style={{ opacity: k2, fontSize: 40, fontWeight: 700, backgroundImage: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>the-memora.com</div>
  </AbsoluteFill>; };

/** Outer wrapper for every teaching reel: black ground, Geist, title, diagram (children), captions, corner mark, end card,
 *  the one-take voiceover once it exists (vo.audio), and optional synthesized sound effects (public/audio/<kind>.wav).
 *  `endAt` = when the end card starts (s). The Memora backing track plays under everything (kit/Music.tsx), ducked under the
 *  voice, its final chord landing on the end card; music={false} leaves it out (only for a reel whose own sound must stand alone). */
export type Sfx = { at: number; kind: 'tick' | 'whoosh' | 'pop' | 'chime'; volume?: number };
export const TeachShell: React.FC<{ vo: Vo; title: string; reveal?: { at: number; text: string }; endAt: number; sfx?: Sfx[]; music?: boolean; children: React.ReactNode }> =
  ({ vo, title, reveal, endAt, sfx = [], music = true, children }) => {
  const { fps } = useVideoConfig(); const f = useCurrentFrame();
  const fade = interpolate(f / fps, [endAt - END_FADE, endAt], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ background: C.bg, fontFamily: FONT, color: C.text }}>
    <style>{`@font-face{font-family:Geist;src:url(${staticFile('geist.woff2')}) format('woff2');font-weight:100 900;}`}</style>
    <AbsoluteFill style={{ opacity: fade }}>
      {children}
      {/* the title is painted after the scene: on a cover it sits over the top of the stage (THUMB_TITLE_Y) */}
      <Title text={title} reveal={reveal} />
      <Captions vo={vo} />
    </AbsoluteFill>
    <CornerMark until={endAt} />
    <EndCard at={endAt} />
    {vo.audio && <Sequence from={Math.round(vo.audio.at * fps)}><Audio src={staticFile(vo.audio.file)} /></Sequence>}
    {music && <MusicBed lines={vo.lines} anchor={endAt} />}
    {sfx.map((x, i) => <Sequence key={'sfx' + i} from={Math.round(x.at * fps)} durationInFrames={Math.round(1.5 * fps)}>
      <Audio src={staticFile(`audio/${x.kind}.wav`)} volume={x.volume ?? 0.25} /></Sequence>)}
  </AbsoluteFill>; };
