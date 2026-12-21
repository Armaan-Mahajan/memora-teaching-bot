"""RUNBOOK.md: approved reels are posted to Instagram after the verdict is recorded, the staged files are always
deleted, and sources are added before the YouTube and Instagram text is checked."""
import os
import re

RUNBOOK = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'RUNBOOK.md'),
               encoding='utf-8').read()


def section(title):
    m = re.search(rf'^#+ {re.escape(title)}\n(.*?)(?=^## |\Z)', RUNBOOK, re.S | re.M)
    assert m, title
    return m.group(1)


def test_instagram_section_comes_after_the_verdict():
    verdict = RUNBOOK.index('teach_sql.py verdict')
    post = RUNBOOK.index('### Post to Instagram')
    assert verdict < post < RUNBOOK.index('## Hard limits')


def test_instagram_steps_in_order():
    s = section('Post to Instagram')
    order = ['get_publishable_keys', '$G reserve-sql --bot teaching', '$G put S', '$G start-sql S', '$G status-sql S',
             '$G delete S', '$G publish-sql S', '$G fail-sql S', '$G leftovers-sql']
    pos = [s.index(x) for x in order]
    assert pos == sorted(pos), dict(zip(order, pos))
    assert re.search(r'\*\*always\*\*[^\n]*delete', s, re.I)
    assert '-thumbnail.jpg' in s and 'ig-<n>.txt' in s
    assert 'Posted to Instagram' in s and 'Instagram failed' in s
    assert 'check the profile' in s
    assert 'carousel' in s.lower()


def test_sources_added_before_the_checks():
    after = section('After review: Instagram and YouTube text')
    assert after.index('sources.py yt') < after.index('yt_meta.py ~/teach-run/yt-<n>.json')
    assert 'sources.py ig' in after and 'ig-<n>.txt' in after


def test_hard_limits_allow_the_tools_and_instagram_posting():
    s = section('Hard limits')
    assert 'ig_post.py' in s and 'sources.py' in s and 'get_publishable_keys' in s
    assert 'never post to Instagram' not in s
    assert re.search(r'posts?\s+approved\s+reels\s+to\s+Instagram', s)
