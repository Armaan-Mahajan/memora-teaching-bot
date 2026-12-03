// Brand tokens + frame geometry shared by every teaching reel. Scene code uses these, never ad-hoc colors.
// Palette: Memora's violet→blue brand pair is the primary "ink" of every diagram; amber is the one contrast accent
// (the thing that changed / the answer); red is reserved for "wrong" or "error"; green for "correct".
export const FPS = 30;
export const FRAME = { w: 1080, h: 1920 };
// Instagram overlays its own UI: keep text out of the top ~220 px and bottom ~330 px (caption, buttons, username),
// and out of the right-hand button column (x > 960) below y ≈ 1100.
export const SAFE = { top: 220, bottom: 1590, left: 60, right: 1020 };
export const C = {
  bg: '#000000', grid: '#16161d', gridAxis: '#3f3f46', line: '#27272a',
  text: '#fafafa', textSoft: '#e4e4e7', muted: '#a1a1aa', faint: '#52525b',
  violet: '#8b5cf6', violetL: '#a78bfa', blue: '#3b82f6', blueL: '#60a5fa',
  amber: '#fbbf24', red: '#f87171', green: '#34d399',
};
export const GRAD = `linear-gradient(90deg, ${C.violetL}, ${C.blueL})`;
export const FONT = 'Geist, sans-serif';
// Type scale (px at 1080 wide). Nothing under 28 px: it's unreadable on a phone.
export const TYPE = { title: 64, caption: 60, math: 72, label: 40, small: 32 };
// Layout bands (y, px). The diagram owns the middle; the title sits above it and the caption below it, as in the format brief.
export const BAND = { title: 250, stage: { top: 440, bottom: 1290 }, caption: 1400, mark: 1525 };
