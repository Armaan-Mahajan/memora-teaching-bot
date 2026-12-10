// take.mjs <reel_dir> <voice name> — record a reel's whole voiceover as ONE ElevenLabs take, with character timings.
//
// Why one take: the reference channels' narration flows across sentences; per-line requests reset the delivery every
// line. The script's lines are joined with spaces, sent once to /with-timestamps, and tools/align_vo.py cuts the
// alignment back into lines and words (so scene beats keyed to line ids and words follow the real voice).
//
// Writes <reel_dir>/take.json (text sent, voice, model, alignment) and reels/remotion/public/vo/<slug>.mp3.
// Key: network secret in the routine (never seen here), ELEVENLABS_API_KEY locally. Temporary failures (network, 429,
// 5xx) are retried up to 3 times with 5 s / 15 s pauses (1 s with RETRY_FAST), each noted in RETRY_LOG.
import fs from 'fs';
import path from 'path';
import { curlFetch } from './http.mjs';

const [dir, voiceName] = process.argv.slice(2);
if (!dir || !voiceName) { console.error('usage: node take.mjs <reel_dir> "<voice name>"'); process.exit(2); }
const cfg = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const voice = cfg.voices.find(v => v.name.toLowerCase() === voiceName.toLowerCase());
if (!voice) { console.error(`no voice "${voiceName}" in reels/config.json (have: ${cfg.voices.map(v => v.name).join(', ')})`); process.exit(2); }
const script = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8'));
const strip = s => s.replace(/[*_~]/g, '');
// One tone for the whole reel (FORMAT.md "Tone", tools/tone.py): said once, at the start of the take; on eleven_v4 a tag
// holds until the next one. align_vo.py drops tags from the alignment, so the words still line up.
const tone = script.tone || 'matter-of-fact';
const text = `[${tone}] ` + script.lines.map(l => strip(l.text)).join(' ');
// a long script (FORMAT.md "Length", up to 260 words) runs to about 1,500 characters
if (text.length > 1800) { console.error(`script is ${text.length} characters; keep a reel under 1800`); process.exit(2); }

const API = process.env.ELEVENLABS_API_BASE || 'https://api.elevenlabs.io/v1';
const H = { 'content-type': 'application/json' };
if (process.env.ELEVENLABS_API_KEY) H['xi-api-key'] = process.env.ELEVENLABS_API_KEY;
const sleep = ms => new Promise(r => setTimeout(r, process.env.RETRY_FAST ? 1000 : ms));
const note = msg => { console.log(`  retry: ${msg}`); if (process.env.RETRY_LOG) fs.appendFileSync(process.env.RETRY_LOG, `voice ${script.slug}: ${msg}\n`); };

let r;
for (let attempt = 1; ; attempt++) {
  let why;
  try { r = await curlFetch(`${API}/text-to-speech/${voice.id}/with-timestamps?output_format=mp3_44100_128`, {
      method: 'POST', headers: H, body: JSON.stringify({ text, model_id: cfg.voice_model, voice_settings: cfg.voice_settings }) }); why = r.status; }
  catch (e) { r = null; why = `network error (${e.cause?.code || e.message})`; }
  const temporary = !r || r.status === 429 || r.status >= 500;
  if (!temporary || attempt === 3) { if (attempt > 1) note(`take: ${r && r.ok ? `ok on attempt ${attempt}` : `still failing after 3 attempts (${why})`}`); break; }
  console.log(`  take: ${why}, retrying (attempt ${attempt} of 3)`);
  await sleep(attempt === 1 ? 5000 : 15000);
}
if (!r) { console.error('take failed: network'); process.exit(1); }
if (!r.ok) { console.error(`take failed: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(r.status === 429 || r.status >= 500 ? 1 : 2); }
const j = await r.json();
const pub = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'remotion', 'public', 'vo');
fs.mkdirSync(pub, { recursive: true });
fs.writeFileSync(path.join(pub, `${script.slug}.mp3`), Buffer.from(j.audio_base64, 'base64'));
fs.writeFileSync(path.join(dir, 'take.json'), JSON.stringify({ text, voice: voice.name, voice_id: voice.id, model: cfg.voice_model,
  file: `vo/${script.slug}.mp3`, alignment: j.alignment }, null, 1));
console.log(`take ok: ${voice.name}, ${text.length} characters → public/vo/${script.slug}.mp3`);
