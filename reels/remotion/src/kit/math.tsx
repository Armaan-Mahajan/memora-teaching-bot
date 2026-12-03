// Diagram primitives. Every position comes from a coordinate system (Plane) so a point is placed by its value,
// never by hand-typed pixels: if the number is right, the picture is right.
import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { C, TYPE } from './tokens';

/** Put <GlowDefs/> once inside an <svg>, then use filter="url(#glow)" (strong) or "url(#glowSoft)" on any group. */
export const GlowDefs: React.FC = () => (
  <defs>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="wide" />
      <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="tight" />
      <feMerge><feMergeNode in="wide" /><feMergeNode in="wide" /><feMergeNode in="tight" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
    <filter id="glowSoft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b" />
      <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  </defs>);

/** A coordinate system: `unit` px per 1, origin at (cx, cy) in frame pixels, y up. */
export type Plane = { cx: number; cy: number; unit: number; x: (v: number) => number; y: (v: number) => number; p: (re: number, im: number) => [number, number] };
export const plane = (cx: number, cy: number, unit: number): Plane => ({
  cx, cy, unit, x: v => cx + v * unit, y: v => cy - v * unit, p: (re, im) => [cx + re * unit, cy - im * unit] });

/** Grid + axes for a plane, from -r..r in both directions. `reveal` 0→1 draws the axes out from the origin. */
export const Grid: React.FC<{ P: Plane; r: number; reveal?: number; axes?: 'both' | 'x' | 'none'; opacity?: number }> = ({ P, r, reveal = 1, axes = 'both', opacity = 1 }) => {
  const L: React.ReactNode[] = []; const span = r * P.unit * reveal;
  for (let i = -r; i <= r; i++) {
    if (i === 0) continue;
    L.push(<line key={'v' + i} x1={P.x(i)} y1={P.y(r)} x2={P.x(i)} y2={P.y(-r)} stroke={C.grid} strokeWidth={2} />);
    L.push(<line key={'h' + i} x1={P.x(-r)} y1={P.y(i)} x2={P.x(r)} y2={P.y(i)} stroke={C.grid} strokeWidth={2} />);
  }
  return <g opacity={opacity}>
    <g opacity={reveal}>{L}</g>
    {axes !== 'none' && <line x1={P.cx - span} y1={P.cy} x2={P.cx + span} y2={P.cy} stroke={C.gridAxis} strokeWidth={3} />}
    {axes === 'both' && <line x1={P.cx} y1={P.cy - span} x2={P.cx} y2={P.cy + span} stroke={C.gridAxis} strokeWidth={3} />}
  </g>; };

/** A glowing arrow from a to b (plane values). */
export const Arrow: React.FC<{ P: Plane; from?: [number, number]; to: [number, number]; color?: string; width?: number; opacity?: number }> = ({ P, from = [0, 0], to, color = C.blueL, width = 8, opacity = 1 }) => {
  const [x1, y1] = P.p(...from), [x2, y2] = P.p(...to); const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return null;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len, h = Math.min(30, len * 0.4);
  const bx = x2 - ux * h, by = y2 - uy * h;
  return <g filter="url(#glow)" opacity={opacity}>
    <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeLinecap="round" />
    <polygon points={`${x2},${y2} ${bx - uy * h * 0.55},${by + ux * h * 0.55} ${bx + uy * h * 0.55},${by - ux * h * 0.55}`} fill={color} />
  </g>; };

/** A dot at a plane value: crisp, solid in its color, with a thin dark edge so it reads on top of lines, and a faint
 *  unblurred halo. (No glow filter: a blurred white dot looks bright and smeared, and hides exactly where the point is.) */
export const Dot: React.FC<{ P: Plane; at: [number, number]; color?: string; r?: number; opacity?: number }> = ({ P, at, color = C.blueL, r = 14, opacity = 1 }) => {
  const [x, y] = P.p(...at);
  return <g opacity={opacity}>
    <circle cx={x} cy={y} r={r + 7} fill={color} opacity={0.18} />
    <circle cx={x} cy={y} r={r} fill={color} stroke={C.bg} strokeWidth={3} />
  </g>; };

/** An arc of radius `rad` (plane units) around the origin from angle a0 to a1 (radians, counter-clockwise positive). */
export const Arc: React.FC<{ P: Plane; rad: number; a0: number; a1: number; color?: string; width?: number; dashed?: boolean; opacity?: number }> = ({ P, rad, a0, a1, color = C.amber, width = 5, dashed, opacity = 1 }) => {
  if (Math.abs(a1 - a0) < 1e-3) return null;
  const n = 64, pts: string[] = [];
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; const [x, y] = P.p(rad * Math.cos(a), rad * Math.sin(a)); pts.push(`${x},${y}`); }
  return <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? '4 16' : undefined} opacity={opacity} filter="url(#glowSoft)" />; };

/** A text label pinned to a plane value (dx, dy in px). For maths, use <Tex>. */
export const Label: React.FC<{ P: Plane; at: [number, number]; children: React.ReactNode; color?: string; dx?: number; dy?: number; size?: number; opacity?: number }> = ({ P, at, children, color = C.textSoft, dx = 0, dy = -40, size = TYPE.label, opacity = 1 }) => {
  const [x, y] = P.p(...at);
  return <text x={x + dx} y={y + dy} fill={color} fontSize={size} fontWeight={700} textAnchor="middle" opacity={opacity} style={{ fontFamily: 'Geist, sans-serif' }}>{children}</text>; };

/** KaTeX maths. Pass the TeX with String.raw`...` so backslashes survive (a plain string silently eats `\;`, `\,`, …). */
export const Tex: React.FC<{ tex: string; color?: string; size?: number; style?: React.CSSProperties }> = ({ tex, color = C.text, size = TYPE.math, style }) => (
  <span style={{ color, fontSize: size, ...style }} dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { throwOnError: true, strict: 'error' }) }} />);

/** Format a complex number the way a textbook writes it: 3, -2i, 1 + 3i, -1 - i. Labels are printed from values, never typed. */
export const fmtComplex = (re: number, im: number): string => {
  const r = Math.round(re * 1000) / 1000, m = Math.round(im * 1000) / 1000;
  const imPart = (v: number) => (Math.abs(v) === 1 ? '' : String(Math.abs(v))) + 'i';
  if (m === 0) return String(r);
  if (r === 0) return (m < 0 ? '-' : '') + imPart(m);
  return `${r} ${m < 0 ? '-' : '+'} ${imPart(m)}`; };
