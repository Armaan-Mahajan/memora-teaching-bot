"""lint_reel.py's 3D rules (FORMAT.md "3D"). Run: cd reels/remotion/tools && python3 -m pytest test_lint_3d.py -q"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TOPICS = {"topics": [{"slug": "flat-one", "visual": "2d"}, {"slug": "solid-one", "visual": "3d"}]}

BASE = """import React from 'react';
import { TeachShell, Stage3D, beats, coldOpen, plane } from '../../kit';
import voJson from './vo.json';
import D from './data.json';
import S from './script.json';
const B = beats(voJson as any);
const P = plane(540, 835, 100);
export const END_AT = 10; export const DURATION = 12; export const REVEAL_AT = null;
export const COLD_OPEN = %(cold)s;
%(moment_export)s
export const Reel: React.FC = () => <TeachShell vo={voJson as any} %(shell)s endAt={END_AT}>
  %(stage)s
</TeachShell>;
"""


def make(tmp, slug, stage='<Stage3D P={P} moment={MOMENT} end={END_AT}>{null}</Stage3D>',
         moment_export='export const MOMENT = { at: 5, dur: 2.5 };', extra='',
         cold='coldOpen(voJson as any, B.end)', shell='script={S} coldOpen={COLD_OPEN}'):
    d = tmp / slug; d.mkdir()
    (d / 'Reel.tsx').write_text(BASE % {'stage': stage, 'moment_export': moment_export, 'cold': cold, 'shell': shell} + extra)
    (d / 'script.json').write_text(json.dumps({"title": "T", "lines": []}))
    (d / 'compute.py').write_text('')
    t = tmp / 'topics.json'; t.write_text(json.dumps(TOPICS))
    return d


def lint(d, restore=False):
    env = {**os.environ, 'TOPICS_JSON': str(d.parent / 'topics.json')}
    env.pop('RESTORE', None)
    if restore: env['RESTORE'] = restore if isinstance(restore, str) else '1'
    return subprocess.run([sys.executable, os.path.join(HERE, 'lint_reel.py'), str(d)], capture_output=True, text=True, env=env)


def test_flat_reel_with_one_moment_passes(tmp_path):
    r = lint(make(tmp_path, 'flat-one')); assert r.returncode == 0, r.stdout


def test_no_stage3d_fails(tmp_path):
    r = lint(make(tmp_path, 'flat-one', stage='{null}')); assert r.returncode == 1 and 'Stage3D' in r.stdout


def test_flat_without_moment_fails(tmp_path):
    r = lint(make(tmp_path, 'flat-one', stage='<Stage3D P={P}>{null}</Stage3D>', moment_export=''))
    assert r.returncode == 1 and 'MOMENT' in r.stdout


def test_flat_with_two_moments_fails(tmp_path):
    two = '<Stage3D P={P} moment={MOMENT}>{null}</Stage3D><Stage3D P={P} moment={MOMENT}>{null}</Stage3D>'
    r = lint(make(tmp_path, 'flat-one', stage=two)); assert r.returncode == 1 and 'one' in r.stdout


def test_3d_topic_needs_no_moment(tmp_path):
    r = lint(make(tmp_path, 'solid-one', stage="<Stage3D P={P} cam={{ az: 0.5, el: 0.4 }}>{null}</Stage3D>", moment_export=''))
    assert r.returncode == 0, r.stdout


def test_unknown_slug_is_flat(tmp_path):
    r = lint(make(tmp_path, 'not-listed', stage='<Stage3D P={P}>{null}</Stage3D>', moment_export=''))
    assert r.returncode == 1 and 'MOMENT' in r.stdout


def test_useframe_banned(tmp_path):
    r = lint(make(tmp_path, 'flat-one', extra='\nconst x = useFrame;\n')); assert r.returncode == 1 and 'useFrame' in r.stdout


def test_three_import_banned(tmp_path):
    r = lint(make(tmp_path, 'flat-one', extra="\nimport * as THREE from 'three';\n")); assert r.returncode == 1


def test_restore_skips_only_3d_rules(tmp_path):
    old = make(tmp_path, 'flat-one', stage='{null}', moment_export='')
    assert lint(old, restore=True).returncode == 0
    (old / 'Reel.tsx').write_text((old / 'Reel.tsx').read_text() + '\nconst r = Math.random();\n')
    assert lint(old, restore=True).returncode == 1          # every other rule still applies


def test_repeat_post_on_3d_topic_uses_script_topic(tmp_path):
    # RUNBOOK 1.3: a second post on a topic lives in <topic>-<n> with "topic" set in script.json
    d = make(tmp_path, 'solid-one-2', stage='<Stage3D P={P} cam={{ az: 0.3, el: 0.4 }}>{null}</Stage3D>', moment_export='')
    (d / 'script.json').write_text(json.dumps({"title": "T", "topic": "solid-one", "lines": []}))
    r = lint(d); assert r.returncode == 0, r.stdout


def test_moment_without_end_fails(tmp_path):
    # without end={END_AT} the camera's swing isn't clamped to the reel and can run into the end card
    r = lint(make(tmp_path, 'flat-one', stage='<Stage3D P={P} moment={MOMENT}>{null}</Stage3D>'))
    assert r.returncode == 1 and 'end={END_AT}' in r.stdout


def test_restore_zero_keeps_3d_rules(tmp_path):
    old = make(tmp_path, 'flat-one', stage='<svg />', moment_export='')
    assert lint(old, restore='0').returncode == 1


def test_useframe_in_a_comment_is_fine(tmp_path):
    r = lint(make(tmp_path, 'flat-one', extra='\n// the kit never uses useFrame: the camera is a function of the frame\n'))
    assert r.returncode == 0, r.stdout
