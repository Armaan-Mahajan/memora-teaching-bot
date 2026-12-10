"""lint_reel.py's hook and look rules (FORMAT.md "The hook", "The look"): a cold open, and the title block from script.json.
Run: cd reels/remotion/tools && python3 -m pytest test_lint_hook.py -q"""
from test_lint_3d import lint, make


def test_new_reel_passes(tmp_path):
    r = lint(make(tmp_path, 'flat-one')); assert r.returncode == 0, r.stdout


def test_cold_open_required(tmp_path):
    d = make(tmp_path, 'flat-one'); src = (d / 'Reel.tsx').read_text()
    (d / 'Reel.tsx').write_text(src.replace('export const COLD_OPEN = coldOpen(voJson as any, B.end);', ''))
    r = lint(d); assert r.returncode == 1 and 'COLD_OPEN' in r.stdout


def test_cold_open_passed_to_the_shell(tmp_path):
    r = lint(make(tmp_path, 'flat-one', shell='script={S}'))
    assert r.returncode == 1 and 'coldOpen={COLD_OPEN}' in r.stdout


def test_title_block_from_script_json(tmp_path):
    r = lint(make(tmp_path, 'flat-one', shell='title="T" coldOpen={COLD_OPEN}'))
    assert r.returncode == 1 and 'script={S}' in r.stdout


def test_restore_skips_the_hook_rules(tmp_path):
    d = make(tmp_path, 'flat-one', shell='title="T"'); src = (d / 'Reel.tsx').read_text()
    (d / 'Reel.tsx').write_text(src.replace('export const COLD_OPEN = coldOpen(voJson as any, B.end);', ''))
    assert lint(d, restore=True).returncode == 0


def test_scene_reads_the_frame_inside_the_shell(tmp_path):
    # the cold open freezes the scene by giving it another frame: a scene that reads the frame in the same component
    # that renders <TeachShell> never sees it, and the cold open shows the wrong picture
    r = lint(make(tmp_path, 'flat-one', extra='', shell='script={S} coldOpen={COLD_OPEN} data-x={useCurrentFrame()}'))
    assert r.returncode == 1 and 'Scene' in r.stdout


def test_scene_component_passes(tmp_path):
    d = make(tmp_path, 'flat-one'); src = (d / 'Reel.tsx').read_text()
    src = src.replace("export const Reel: React.FC = () => <TeachShell", "const Scene: React.FC = () => { const f = useCurrentFrame(); return null; };\nexport const Reel: React.FC = () => <TeachShell")
    (d / 'Reel.tsx').write_text(src)
    r = lint(d); assert r.returncode == 0, r.stdout
