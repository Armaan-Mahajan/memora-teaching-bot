// stills.mjs <slug> <outDir> [sheet|carousel|image|thumbnail|all] — stills from a reel's own scene code.
//
//   sheet      frame 0 (00-open: the cold open) + one frame 60% of the way through every voiceover line + one in the end card → <out>/sheet/*.jpg and a
//              contact sheet <out>/sheet.jpg (looked at before anything is delivered). Also the caption check pairs:
//              every sheet frame and every planned carousel / image slide, rendered with and without its caption →
//              <out>/capcheck/NN-<name>.png + NN-<name>-nocap.png, for tools/caption_check.py (plan.sh check runs it)
//   carousel   script.json "carousel": [{"line": "<id>", "at": 0..1, "plus": s}] (at = how far through the line, default
//              0.95; plus = extra seconds, for an animation that finishes after the line does),
//              each rendered with the WHOLE line as its caption, cropped to Instagram's 1080×1350 → <out>/carousel/NN.png,
//              plus the end card as the last slide
//   image      script.json "image": {"line", "at", "plus"} → <out>/image.png (1080×1350)
//   thumbnail  script.json "thumbnail" (and optional "thumbnail_alt"): {"line", "at", "plus"} → <out>/thumbnail.jpg
//              (-alt.jpg), full 1080×1920: the hook title inside the 3:4 grid crop, no caption. The Instagram cover and
//              the YouTube Shorts thumbnail. "thumbnail" shows the complete, labelled diagram; "thumbnail_alt" a frame
//              before the answer appears (no spoiler).
//
// Before rendering anything, in every mode, each planned carousel / image / thumbnail frame is checked against the
// shell's transition windows (the title swapping to the answer, the fade into the end card, a flat topic's 3D moment;
// composition props, from kit shellWindows). A frame inside one catches two states at once (e.g. hook and answer titles overlapping), so the
// tool stops and names the entry to move. Stills render the whole line as a static caption, so caption phrase changes
// can't appear in them.
//
// The 1080×1350 crop is y 200…1550 of the 1080×1920 frame: title, stage, caption and corner mark all fit (FORMAT.md).
// Needs ffmpeg (crop, contact sheet). plan.sh sets REMOTION_BROWSER to the pre-installed headless shell.
import { bundle } from '@remotion/bundler';
import { selectComposition, renderStill } from '@remotion/renderer';
import { execFileSync } from 'child_process';
import fs from 'fs'; import path from 'path'; import url from 'url';

const MODES = ['sheet', 'carousel', 'image', 'thumbnail', 'all'];
const [slug, outDir, mode = 'all'] = process.argv.slice(2);
if (!slug || !outDir || !MODES.includes(mode)) { console.error(`usage: node tools/stills.mjs <slug> <outDir> [${MODES.join('|')}]`); process.exit(2); }
const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src', 'reels', slug);
const script = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8'));
const vo = JSON.parse(fs.readFileSync(path.join(dir, 'vo.json'), 'utf8'));
const line = id => { const l = vo.lines.find(l => l.id === id); if (!l) throw new Error(`script has no line "${id}"`); return l; };
const timeOf = s => line(s.line).at + (s.at ?? 0.95) * line(s.line).dur + (s.plus ?? 0);
fs.mkdirSync(outDir, { recursive: true });

const browserExecutable = process.env.REMOTION_BROWSER || null;
const serveUrl = await bundle({ entryPoint: path.join(root, 'src', 'index.ts'), publicDir: path.join(root, 'public') });
// 3D layers (kit/three.tsx) render on the CPU through SwiftShader: the same GL as plan.sh render.
const chromiumOptions = { gl: 'swangle' };
const comp = await selectComposition({ serveUrl, id: slug, inputProps: {}, browserExecutable, chromiumOptions });
const last = comp.durationInFrames - 1;
const frameAt = s => Math.max(0, Math.min(last, Math.round(s * 30)));

// ── every planned still frame vs the shell's transition windows ──────────────────────────────────────────────────────
const windows = comp.props.windows;
if (!Array.isArray(windows)) throw new Error('composition has no transition windows (Root.tsx / register_reels.py out of date?)');
const planned = [
  ...(script.carousel ?? []).map((s, i) => ({ what: `carousel slide ${i + 1} (line "${s.line}")`, s })),
  ...(script.image ? [{ what: `image (line "${script.image.line}")`, s: script.image }] : []),
  ...(script.thumbnail ? [{ what: `thumbnail (line "${script.thumbnail.line}")`, s: script.thumbnail }] : []),
  ...(script.thumbnail_alt ? [{ what: `thumbnail_alt (line "${script.thumbnail_alt.line}")`, s: script.thumbnail_alt }] : []),
];
const NAME = { title: 'the title changing to the answer', end: 'the fade into the end card', moment: 'the 3D moment (camera off flat, labels hidden)',
  cold: "the cold open's rewind to the story" };
const clashes = [];
for (const p of planned) {
  const t = frameAt(timeOf(p.s)) / 30;
  for (const w of windows) if (t >= w.from && t <= w.to)
    clashes.push(`${p.what} at ${t.toFixed(2)} s lands in ${NAME[w.kind]} (${w.from.toFixed(2)}–${w.to.toFixed(2)} s): move its "at"/"plus" out of that window`);
}
if (clashes.length) { console.error('STILL FRAME IN A TRANSITION'); clashes.forEach(c => console.error('  - ' + c)); process.exit(1); }

const shot = async (frame, file, inputProps = {}) => {
  const jpeg = file.endsWith('.jpg');
  await renderStill({ composition: comp, serveUrl, frame, output: file, imageFormat: jpeg ? 'jpeg' : 'png', ...(jpeg ? { jpegQuality: 90 } : {}), inputProps, browserExecutable, chromiumOptions });
};
const crop = (src, dst) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', 'crop=1080:1350:0:200', dst]);

if (mode === 'sheet' || mode === 'all') {
  const d = path.join(outDir, 'sheet'); fs.mkdirSync(d, { recursive: true });
  // frame 0 first: the cold open's payoff picture is what a viewer sees before a word is said (FORMAT.md "The hook")
  const shots = [{ name: 'open', t: 0 }].concat(vo.lines.map(l => ({ name: l.id, t: l.at + 0.6 * l.dur })), [{ name: 'zz-end', t: comp.durationInFrames / 30 - 0.5 }]);
  for (const [i, s] of shots.entries()) await shot(frameAt(s.t), path.join(d, `${String(i).padStart(2, '0')}-${s.name}.jpg`));
  const files = fs.readdirSync(d).filter(f => f.endsWith('.jpg')).sort();
  const cols = 6, rows = Math.ceil(files.length / cols);
  const args = ['-loglevel', 'error', '-y'];
  files.forEach(f => args.push('-i', path.join(d, f)));
  const scaled = files.map((_, i) => `[${i}:v]scale=270:480[s${i}]`).join(';');
  const pads = Array.from({ length: rows * cols - files.length }, (_, k) => `color=black:s=270x480:d=1[p${k}]`);
  const inputs = files.map((_, i) => `[s${i}]`).concat(pads.map((_, k) => `[p${k}]`)).join('');
  const layout = Array.from({ length: rows * cols }, (_, i) => `${(i % cols) * 270}_${Math.floor(i / cols) * 480}`).join('|');
  args.push('-filter_complex', `${scaled}${pads.length ? ';' + pads.join(';') : ''};${inputs}xstack=inputs=${rows * cols}:layout=${layout}`, '-frames:v', '1', path.join(outDir, 'sheet.jpg'));
  execFileSync('ffmpeg', args);
  console.log(`  sheet: ${files.length} frames → ${path.join(outDir, 'sheet.jpg')}`);
  // caption check pairs (the end card has no caption)
  const cc = path.join(outDir, 'capcheck'); fs.mkdirSync(cc, { recursive: true });
  const pairs = vo.lines.map(l => ({ name: `line-${l.id}`, t: l.at + 0.6 * l.dur, props: {} }))
    .concat((script.carousel ?? []).map((s, i) => ({ name: `carousel-${String(i + 1).padStart(2, '0')}-${s.line}`, t: timeOf(s), props: { slide: { line: s.line } } })))
    .concat(script.image ? [{ name: `image-${script.image.line}`, t: timeOf(script.image), props: { slide: { line: script.image.line } } }] : []);
  for (const [i, s] of pairs.entries()) {
    const base = path.join(cc, `${String(i).padStart(2, '0')}-${s.name}`);
    await shot(frameAt(s.t), `${base}.png`, s.props);
    await shot(frameAt(s.t), `${base}-nocap.png`, { ...s.props, nocap: true });
  }
  console.log(`  caption check: ${pairs.length} frame pairs → ${cc}`);
}
if ((mode === 'carousel' || mode === 'all') && script.carousel) {
  const d = path.join(outDir, 'carousel'); fs.mkdirSync(d, { recursive: true });
  for (const [i, s] of script.carousel.entries()) {
    const tmp = path.join(d, `full-${i}.png`);
    await shot(frameAt(timeOf(s)), tmp, { slide: { line: s.line } });
    crop(tmp, path.join(d, `${String(i + 1).padStart(2, '0')}.png`)); fs.rmSync(tmp);
  }
  const tmp = path.join(d, 'full-end.png'); await shot(last, tmp);
  crop(tmp, path.join(d, `${String(script.carousel.length + 1).padStart(2, '0')}.png`)); fs.rmSync(tmp);
  console.log(`  carousel: ${script.carousel.length + 1} slides → ${d}`);
}
if ((mode === 'image' || mode === 'all') && script.image) {
  const tmp = path.join(outDir, 'image-full.png');
  await shot(frameAt(timeOf(script.image)), tmp, { slide: { line: script.image.line } });
  crop(tmp, path.join(outDir, 'image.png')); fs.rmSync(tmp);
  console.log(`  image → ${path.join(outDir, 'image.png')}`);
}
if ((mode === 'thumbnail' || mode === 'all') && script.thumbnail) {
  for (const [key, file] of [['thumbnail', 'thumbnail.jpg'], ['thumbnail_alt', 'thumbnail-alt.jpg']]) {
    if (!script[key]) continue;
    await shot(frameAt(timeOf(script[key])), path.join(outDir, file), { thumb: true });
    console.log(`  ${key} → ${path.join(outDir, file)}`);
  }
}
