"""sources.py: only reputable sources reach the YouTube description and the Instagram caption."""
import json
import os
import subprocess
import sys

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sources  # noqa: E402

KOCH = os.path.join(HERE, '..', 'src', 'reels', 'koch-snowflake', 'script.json')
SITE = 'Learn it, then actually remember it: the-memora.com'
YT = {'title': 'Why a coastline has no true length #shorts #fractals',
      'description': f'Measure a coastline with a shorter ruler and it gets longer.\n\n{SITE}\n\n#maths #geometry #memora',
      'tags': 'coastline paradox, fractal, koch snowflake, memora'}
IG = 'A coastline gets longer the closer you measure it \U0001F30A\n\nLink in bio.\n\n#maths #fractals #memora'


def run(*args):
    return subprocess.run([sys.executable, os.path.join(HERE, 'sources.py'), *map(str, args)],
                          capture_output=True, text=True)


@pytest.mark.parametrize('url', ['https://doi.org/10.1126/science.156.3775.636', 'https://web.mit.edu/x',
                                 'https://www.ox.ac.uk/a', 'https://www.nasa.gov/b', 'https://www.nature.com/articles/1',
                                 'https://mathshistory.st-andrews.ac.uk/Biographies/Koch/', 'http://home.cern/science',
                                 'https://www.unimelb.edu.au/p', 'https://www.britannica.com/science/fractal'])
def test_reputable(url):
    assert sources.reputable(url)


@pytest.mark.parametrize('url', ['https://en.wikipedia.org/wiki/Koch_snowflake', 'https://medium.com/@a/b',
                                 'https://www.youtube.com/watch?v=x', 'https://www.reddit.com/r/math',
                                 'https://www.bbc.co.uk/news/x', 'https://notnasa.gov.evil.com/x', 'ftp://nasa.gov/x',
                                 'https://evilnasa.gov.com/x', 'https://doi.org.evil.com/x', 'not a url', ''])
def test_not_reputable(url):
    assert not sources.reputable(url)


def test_koch_snowflake_keeps_only_doi():
    kept = sources.kept(json.load(open(KOCH, encoding='utf-8')))
    assert [s['url'] for s in kept] == ['https://doi.org/10.1126/science.156.3775.636']


def test_kept_dedupes_and_drops_angle_brackets():
    script = {'sources': [{'line': 'a', 'url': 'https://doi.org/1', 'claim': 'One'},
                          {'line': 'b', 'url': 'https://doi.org/1', 'claim': 'Again'},
                          {'line': 'c', 'url': 'https://doi.org/2', 'claim': 'a <b> c'},
                          {'line': 'd', 'url': 'https://doi.org/3', 'claim': ''}]}
    assert [s['claim'] for s in sources.kept(script)] == ['One']
    assert sources.kept({}) == []


def test_blocks():
    s = [{'url': 'https://doi.org/10.1126/science.156.3775.636',
          'claim': 'Mandelbrot 1967, How Long Is the Coast of Britain? (Science 156:636): measured length grows'}]
    assert sources.yt_block(s) == ('Sources:\n– Mandelbrot 1967, How Long Is the Coast of Britain? (Science 156:636): '
                                   'https://doi.org/10.1126/science.156.3775.636')
    assert sources.ig_block(s) == 'Sources:\n– Mandelbrot 1967, How Long Is the Coast of Britain? (Science 156:636)'


def test_yt_inserts_before_site_line_and_is_idempotent(tmp_path):
    yt = tmp_path / 'yt-1.json'
    yt.write_text(json.dumps(YT, ensure_ascii=False))
    p = run('yt', KOCH, yt)
    assert p.returncode == 0, p.stderr
    assert 'sources: 1 kept, 1 left out' in p.stdout
    desc = json.loads(yt.read_text())['description']
    assert desc == ('Measure a coastline with a shorter ruler and it gets longer.\n\nSources:\n– Mandelbrot 1967, How Long '
                    'Is the Coast of Britain? (Science 156:636): https://doi.org/10.1126/science.156.3775.636\n\n'
                    f'{SITE}\n\n#maths #geometry #memora')
    assert run('yt', KOCH, yt).returncode == 0
    assert json.loads(yt.read_text())['description'] == desc
    assert json.loads(yt.read_text())['title'] == YT['title']


def test_ig_inserts_before_hashtags(tmp_path):
    ig = tmp_path / 'ig-1.txt'
    ig.write_text(IG + '\n', encoding='utf-8')
    assert run('ig', KOCH, ig).returncode == 0
    text = ig.read_text(encoding='utf-8')
    assert text == ('A coastline gets longer the closer you measure it \U0001F30A\n\nLink in bio.\n\nSources:\n'
                    '– Mandelbrot 1967, How Long Is the Coast of Britain? (Science 156:636)\n\n#maths #fractals #memora\n')
    assert run('ig', KOCH, ig).returncode == 0
    assert ig.read_text(encoding='utf-8') == text


def test_no_sources_leaves_files_unchanged(tmp_path):
    script = tmp_path / 'script.json'
    script.write_text(json.dumps({'sources': [{'line': 'h', 'url': 'https://en.wikipedia.org/wiki/X', 'claim': 'X'}]}))
    yt, ig = tmp_path / 'yt.json', tmp_path / 'ig.txt'
    yt.write_text(json.dumps(YT)); ig.write_text(IG)
    before = (yt.read_bytes(), ig.read_bytes())
    p1, p2 = run('yt', script, yt), run('ig', script, ig)
    assert p1.returncode == 0 and p2.returncode == 0 and 'sources: 0 kept, 1 left out' in p1.stdout
    assert (yt.read_bytes(), ig.read_bytes()) == before


def test_yt_refuses_a_description_without_the_site_line(tmp_path):
    yt = tmp_path / 'yt.json'
    yt.write_text(json.dumps(dict(YT, description='No site line\n\n#a #b #memora')))
    assert run('yt', KOCH, yt).returncode == 2


def test_yt_meta_passes_with_sources_block(tmp_path):
    yt = tmp_path / 'yt-1.json'
    yt.write_text(json.dumps(YT, ensure_ascii=False))
    before = subprocess.run([sys.executable, os.path.join(HERE, 'yt_meta.py'), yt], capture_output=True, text=True)
    assert before.returncode == 0, before.stdout
    assert run('yt', KOCH, yt).returncode == 0
    p = subprocess.run([sys.executable, os.path.join(HERE, 'yt_meta.py'), yt], capture_output=True, text=True)
    assert p.returncode == 0, p.stdout


def test_yt_meta_checks_the_5000_byte_cap(tmp_path):
    yt = tmp_path / 'yt-1.json'
    yt.write_text(json.dumps(dict(YT, description='Word ' * 1000 + f'\n\n{SITE}\n\n#maths #geometry #memora')))
    p = subprocess.run([sys.executable, os.path.join(HERE, 'yt_meta.py'), yt], capture_output=True, text=True)
    assert p.returncode == 1 and '5000' in p.stdout
