# One tone for the whole reel (FORMAT.md "Tone"): script.json names it once ("tone"), take.mjs says it once at the start of
# the take, and align_vo.py still lines the words up.
import http.server, json, os, shutil, subprocess, sys, tempfile, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tone import DEFAULT, tone_of, tone_problems

HERE = os.path.dirname(os.path.abspath(__file__)); REELS = os.path.normpath(os.path.join(HERE, '..', '..'))


def script(*texts, **kw):
    return {'slug': 'tone-test', 'lines': [{'id': f'l{i}', 'text': t} for i, t in enumerate(texts)], **kw}


def test_default_tone():
    assert DEFAULT == 'matter-of-fact' and tone_of(script('Three wrong.')) == 'matter-of-fact'


def test_a_line_cannot_set_its_own_tone():
    p = tone_problems(script('Fine.', '[deadpan] They all arrive together.'), where='')
    assert len(p) == 1 and p[0].startswith('lines[1]') and '[deadpan]' in p[0]


def test_unknown_tone_refused():
    assert any(x.startswith('tone') for x in tone_problems(script('Fine.', tone='excited'), where=''))


def test_pauses_allowed():
    assert tone_problems(script('Wait. [short pause] They all arrive.'), where='') == []


def fake_alignment(text):
    chars, s, e, t = [], [], [], 0.0
    for c in text: chars.append(c); s.append(round(t, 3)); t += 0.05; e.append(round(t, 3))
    return {'characters': chars, 'character_start_times_seconds': s, 'character_end_times_seconds': e}


def test_take_opens_with_the_tone_and_still_aligns(monkeypatch):
    d = tempfile.mkdtemp(); sent = []
    s = script('Count my *wrong* answers.', 'Sign up free.', tone='deadpan'); json.dump(s, open(os.path.join(d, 'script.json'), 'w'))

    class H(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers['content-length']))); sent.append(body)
            out = json.dumps({'audio_base64': '', 'alignment': fake_alignment(body['text'])}).encode()
            self.send_response(200); self.send_header('content-type', 'application/json'); self.end_headers(); self.wfile.write(out)
        def log_message(self, *a): pass
    srv = http.server.HTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    env = {**os.environ, 'ELEVENLABS_API_BASE': f'http://127.0.0.1:{srv.server_port}/v1', 'NO_PROXY': '127.0.0.1', 'no_proxy': '127.0.0.1'}
    try:
        cfg = json.load(open(os.path.join(REELS, 'config.json')))
        r = subprocess.run(['node', os.path.join(REELS, 'voice', 'take.mjs'), d, cfg['voices'][0]['name']], env=env, capture_output=True, text=True)
        assert r.returncode == 0, r.stderr + r.stdout
        assert sent[0]['text'] == '[deadpan] Count my wrong answers. Sign up free.'
        r = subprocess.run([sys.executable, os.path.join(HERE, 'align_vo.py'), d], capture_output=True, text=True)
        assert r.returncode == 0, r.stderr + r.stdout
        vo = json.load(open(os.path.join(d, 'vo.json')))
        assert [w['w'] for w in vo['lines'][0]['words']] == ['Count', 'my', 'wrong', 'answers.']
    finally:
        srv.shutdown(); shutil.rmtree(d)
        f = os.path.join(REELS, 'remotion', 'public', 'vo', 'tone-test.mp3')
        if os.path.exists(f): os.remove(f)
