// check.mjs — can this session make an ElevenLabs voiceover? Run by plan.sh before any voice is generated.
// One real text-to-speech request ("Hi.", a few characters of credit) through the same client (curl, via http.mjs) and
// endpoint as take.mjs, so a pass here means the real take will authenticate too. Prints only the HTTP status and
// ElevenLabs' own error code and message, never the key.
// Exit 0 = works · 2 = ElevenLabs refused (auth, permissions, quota: not worth retrying) · 1 = network problem.
import fs from 'fs';
import { curlFetch } from './http.mjs';

const cfg = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const voice = cfg.voices[0];
const model = cfg.voice_model;
const API = process.env.ELEVENLABS_API_BASE || 'https://api.elevenlabs.io/v1';
const headers = { 'content-type': 'application/json' };
if (process.env.ELEVENLABS_API_KEY) headers['xi-api-key'] = process.env.ELEVENLABS_API_KEY;

let r;
try {
  r = await curlFetch(`${API}/text-to-speech/${voice.id}?output_format=mp3_22050_32`, {
    method: 'POST', headers, body: JSON.stringify({ text: 'Hi.', model_id: model }) });
} catch (e) {
  console.log(`elevenlabs check: network error (${e.cause?.code || e.message})`);
  process.exit(1);
}
if (r.ok) { await r.arrayBuffer(); console.log(`elevenlabs check: ok (HTTP ${r.status}, voice ${voice.name}, ${model})`); process.exit(0); }
let code = '', message = '';
const body = await r.text();
try { const d = JSON.parse(body).detail; code = d?.status || d?.code || ''; message = d?.message || (typeof d === 'string' ? d : ''); }
catch { message = body.slice(0, 200); }
console.log(`elevenlabs check: HTTP ${r.status}${code ? ` ${code}` : ''}${message ? `: ${message.slice(0, 240)}` : ''}`);
if (r.status === 401 || r.status === 403 || (r.status === 404 && /workspace/i.test(code + message)))
  console.log('  the key is missing or refused. In the routine it is a network secret on the environment (host api.elevenlabs.io, header xi-api-key, no prefix); locally set ELEVENLABS_API_KEY.');
process.exit(r.status === 429 || r.status >= 500 ? 1 : 2);
