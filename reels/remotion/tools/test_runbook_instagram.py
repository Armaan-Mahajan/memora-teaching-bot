"""RUNBOOK.md: approved reels, carousels and images are posted to Instagram after the verdict is recorded, the staged files are always
deleted, and sources are added before the YouTube and Instagram text is checked."""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_lint import alt_problems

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
    assert 'Carousels and images stay manual' not in s


def test_carousels_and_images_are_posted_without_the_ai_label():
    s = section('Post to Instagram')
    for kind, put in (('carousel', '$G put-photos S --zip "<zip>"'), ('image', '$G put-photos S --image "<image>"')):
        assert f'--kind {kind}' in s or '--kind <kind>' in s, kind
        assert put in s, put
    assert '-carousel.zip' in s and '-image.png' in s
    order = ['$G reserve-sql', '$G put-photos S', '$G start-photos-sql S', '$G status-sql S', '$G delete S',
             '$G publish-sql S']
    pos = [s.index(x) for x in order]
    assert pos == sorted(pos), dict(zip(order, pos))
    assert re.search(r'carousels? and images?[^.]*no AI label', s, re.I)
    assert 'Post by hand.*' not in RUNBOOK


def test_comments_go_off_on_every_instagram_post():
    s = section('Post to Instagram')
    assert 'comments_off' in s and 'comments still on' in s.lower()
    assert re.search(r'comments off', s, re.I)


def test_every_instagram_post_gets_its_text_file():
    after = section('After review: Instagram and YouTube text')
    assert 'For each **reel** approved for Instagram, write' not in after
    assert re.search(r'For each post approved for Instagram[^.]*write `~/teach-run/ig-<n>\.txt`', after)


def test_sources_added_before_the_checks():
    after = section('After review: Instagram and YouTube text')
    assert after.index('sources.py yt') < after.index('yt_meta.py ~/teach-run/yt-<n>.json')
    assert 'sources.py ig' in after and 'ig-<n>.txt' in after


def test_hard_limits_allow_the_tools_and_instagram_posting():
    s = section('Hard limits')
    assert 'ig_post.py' in s and 'sources.py' in s and 'get_publishable_keys' in s
    assert 'never post to Instagram' not in s
    assert re.search(r'posts?\s+approved\s+reels,\s+carousels\s+and\s+images\s+to\s+Instagram', s)
    assert 'carousels and images are Armaan' not in s


def test_posting_order_and_the_daily_limit():
    s = section('Post to Instagram')
    assert 'reels first, then carousels, then images' in s
    assert '`dropped`' in s and "Dropped: over today's limit of 12" in s
    assert re.search(r'12 (Instagram )?posts a day', s)


def assert_safe_after_errors(s, times=1):
    """A publish that errors may have gone live: check, then run publish-sql once more (it records a live post instead of
    posting again). Staged files go before fail-sql, which closes the reservation the delete needs."""
    flat = re.sub(r'\s+', ' ', s)
    assert "don't try again: it may be live" not in flat and "don't retry (it may be live)" not in flat
    assert flat.count('`PUBLISHED` or `FINISHED`: run `$G publish-sql S` once more') == times
    assert not re.search(r'`fail-sql`[^.:]{0,40}(, then|,) `delete`', flat), 'fail-sql before delete leaves files behind'


def test_publish_errors_and_deletes_are_safe():
    s = section('Post to Instagram')
    assert_safe_after_errors(s)
    assert '`delete` (step 4), then `fail-sql`' in re.sub(r'\s+', ' ', s)


def test_every_caption_check_names_its_kind_and_topic():
    """voice_lint.py caption stops without --kind and --topic, so no command in the runbook may leave them out."""
    cmds = [c for c in re.findall(r"voice_lint\.py caption [^`]*", RUNBOOK) if ".txt" in c]
    assert cmds
    for c in cmds: assert "--kind" in c and "--topic" in c, c


def test_the_runbooks_alt_text_passes_its_own_check():
    after = section('After review: Instagram and YouTube text')
    bullet = after[after.index('- *Alt text*'):after.index('**YouTube Shorts**')]
    examples = re.findall(r'`([^`]*"[^`]*)`', bullet)
    assert len(examples) == 2 and alt_problems(examples, 2) == [], examples
    approved = json.loads(re.search(r'```json\n(.*?)```', after, re.S)[1])['approved']
    for a in approved:
        stills = [k for k in ('carousel', 'image') if k in a['posted_as']]
        assert sorted((a.get('instagram') or {}).get('alt_text', {})) == sorted(stills), a['post_no']
    assert any('carousel' in a['posted_as'] for a in approved)
