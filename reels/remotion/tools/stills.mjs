// stills.mjs <slug> <outDir> [sheet|carousel|image|all] — stills from a reel's own scene code.
//
//   sheet     one frame 60% of the way through every voiceover line + one in the end card → <out>/sheet/*.jpg and a
//             contact sheet <out>/sheet.jpg (looked at before anything is delivered)
//   carousel  script.json "carousel": [{"line": "<id>", "at": 0..1, "plus": s}] (at = how far through the line, default
//             0.95; plus = extra seconds, for an animation that finishes after the line does),
//             each rendered with the WHOLE line as its caption, cropped to Instagram's 1080×1350 → <out>/carousel/NN.png,
//             plus the end card as the last slide
//   image     script.json "image": {"line": "<id>", "at": 0..1, "plus": s} → <out>/image.png (1080×1350)
//
// The 1080×1350 crop is y 200…1550 of the 1080×1920 frame: title, stage, caption and corner mark all fit (FORMAT.md).
// Needs ffmpeg (crop, contact sheet).
import { bundle } from '@remotion/bundler';
import { selectComposition, renderStill } from '@remotion/renderer';
import { execFileSync } from 'child_process';
import fs from 'fs'; import path from 'path'; import url from 'url';

const [slug, outDir, mode = 'all'] = process.argv.slice(2);
if (!slug || !outDir) { console.error('usage: node tools/stills.mjs <slug> <outDir> [sheet|carousel|image|all]'); process.exit(2); }
const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src', 'reels', slug);
const script = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8'));
const vo = JSON.parse(fs.readFileSync(path.join(dir, 'vo.json'), 'utf8'));
const line = id => { const l = vo.lines.find(l => l.id === id); if (!l) throw new Error(`script has no line "${id}"`); return l; };
fs.mkdirSync(outDir, { recursive: true });

// plan.sh sets REMOTION_BROWSER to the pre-installed headless shell (unset: Remotion downloads its own)
const browserExecutable = process.env.REMOTION_BROWSER || null;
const serveUrl = await bundle({ entryPoint: path.join(root, 'src', 'index.ts'), publicDir: path.join(root, 'public') });
const comp = await selectComposition({ serveUrl, id: slug, inputProps: {}, browserExecutable });
const last = comp.durationInFrames - 1;
const frameAt = s => Math.max(0, Math.min(last, Math.round(s * 30)));
const shot = async (frame, file, inputProps = {}) => {
  const jpeg = file.endsWith('.jpg');
  await renderStill({ composition: comp, serveUrl, frame, output: file, imageFormat: jpeg ? 'jpeg' : 'png', ...(jpeg ? { jpegQuality: 85 } : {}), inputProps, browserExecutable });
};
const crop = (src, dst) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', 'crop=1080:1350:0:200', dst]);

if (mode === 'sheet' || mode === 'all') {
  const d = path.join(outDir, 'sheet'); fs.mkdirSync(d, { recursive: true });
  const shots = vo.lines.map(l => ({ name: l.id, t: l.at + 0.6 * l.dur })).concat([{ name: 'zz-end', t: comp.durationInFrames / 30 - 0.5 }]);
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
}
if ((mode === 'carousel' || mode === 'all') && script.carousel) {
  const d = path.join(outDir, 'carousel'); fs.mkdirSync(d, { recursive: true });
  const slides = script.carousel.map(s => ({ ...s, t: line(s.line).at + (s.at ?? 0.95) * line(s.line).dur + (s.plus ?? 0) }));
  for (const [i, s] of slides.entries()) {
    const tmp = path.join(d, `full-${i}.png`);
    await shot(frameAt(s.t), tmp, { slide: { line: s.line } });
    crop(tmp, path.join(d, `${String(i + 1).padStart(2, '0')}.png`)); fs.rmSync(tmp);
  }
  const tmp = path.join(d, 'full-end.png'); await shot(last, tmp);
  crop(tmp, path.join(d, `${String(slides.length + 1).padStart(2, '0')}.png`)); fs.rmSync(tmp);
  console.log(`  carousel: ${slides.length + 1} slides → ${d}`);
}
if ((mode === 'image' || mode === 'all') && script.image) {
  const l = line(script.image.line), tmp = path.join(outDir, 'image-full.png');
  await shot(frameAt(l.at + (script.image.at ?? 0.95) * l.dur + (script.image.plus ?? 0)), tmp, { slide: { line: script.image.line } });
  crop(tmp, path.join(outDir, 'image.png')); fs.rmSync(tmp);
  console.log(`  image → ${path.join(outDir, 'image.png')}`);
}
