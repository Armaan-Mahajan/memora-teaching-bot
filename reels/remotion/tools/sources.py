#!/usr/bin/env python3
"""
sources.py — put a learning reel's reputable sources in its YouTube description and Instagram caption.

  sources.py yt <script.json> <yt.json>   a "Sources:" block (– claim: url) just before the site line
  sources.py ig <script.json> <ig.txt>    a "Sources:" block (– claim, no links: they aren't clickable in captions)
                                          just before the last line (the hashtags)

Only sources on the allow-list below are kept (DOI and journal/publisher sites, universities, government and space
agencies, CERN, Britannica, major museums). Wikipedia, blogs, video, forums and news are left out silently: fine for
checking a fact, not for citing it. No reputable source → the file is left as it is. Re-running replaces the block.
Prints "sources: N kept, M left out". Exit 2: bad input.
"""
import json
import re
import sys
import urllib.parse

ALLOW = ('doi.org', 'nature.com', 'science.org', 'sciencemag.org', 'royalsocietypublishing.org', 'springer.com',
         'wiley.com', 'sciencedirect.com', 'aps.org', 'jstor.org', 'britannica.com', 'cern.ch', 'home.cern', 'esa.int',
         'nasa.gov', 'nist.gov', 'si.edu', 'nhm.ac.uk', 'sciencemuseum.org.uk', 'mathshistory.st-andrews.ac.uk')
ACADEMIC = re.compile(r'\.(edu|gov)$|\.(ac|edu|gov)\.[a-z]{2}$')
SITE_LINE = "Learn it, then actually remember it: the-memora.com"
BLOCK = re.compile(r'Sources:\n(?:– [^\n]*\n?)+')
MAX_CLAIM = 120


def reputable(url):
    try:
        u = urllib.parse.urlsplit(url or '')
    except ValueError:
        return False
    host = (u.hostname or '').lower()
    if u.scheme not in ('http', 'https') or not host:
        return False
    return any(host == d or host.endswith('.' + d) for d in ALLOW) or bool(ACADEMIC.search(host))


def short(claim):
    """The claim up to its first ": " (the work and year), at most MAX_CLAIM characters."""
    c = ' '.join(claim.split())
    head = c.split(': ', 1)[0]
    c = head if len(head) >= 15 else c
    return c if len(c) <= MAX_CLAIM else c[:MAX_CLAIM - 1].rstrip() + '…'


def kept(script):
    out, seen = [], set()
    for s in script.get('sources') or []:
        url, claim = (s.get('url') or '').strip(), (s.get('claim') or '').strip()
        if not claim or '<' in claim or '>' in claim or not reputable(url) or url in seen:
            continue
        seen.add(url)
        out.append({'url': url, 'claim': claim})
    return out


def yt_block(srcs):
    return 'Sources:\n' + '\n'.join(f"– {short(s['claim'])}: {s['url']}" for s in srcs)


def ig_block(srcs):
    return 'Sources:\n' + '\n'.join(f"– {short(s['claim'])}" for s in srcs)


def _strip_block(text):
    return BLOCK.sub('', text).replace('\n\n\n', '\n\n')


def main(argv):
    if len(argv) != 4 or argv[1] not in ('yt', 'ig'):
        print(__doc__, file=sys.stderr)
        return 2
    mode, script_path, path = argv[1:]
    try:
        script = json.load(open(script_path, encoding='utf-8'))
    except (OSError, ValueError) as e:
        print(f'{script_path}: {e}', file=sys.stderr)
        return 2
    srcs = kept(script)
    total = len(script.get('sources') or [])
    print(f'sources: {len(srcs)} kept, {total - len(srcs)} left out')
    if not srcs:
        return 0
    try:
        raw = open(path, encoding='utf-8').read()
    except OSError as e:
        print(f'{path}: {e.strerror}', file=sys.stderr)
        return 2
    if mode == 'yt':
        meta = json.loads(raw)
        desc = _strip_block(meta.get('description', ''))
        if SITE_LINE not in desc:
            print(f'{path}: the description has no site line to put the sources before', file=sys.stderr)
            return 2
        meta['description'] = desc.replace(SITE_LINE, yt_block(srcs) + '\n\n' + SITE_LINE, 1)
        open(path, 'w', encoding='utf-8').write(json.dumps(meta, ensure_ascii=False, indent=1) + '\n')
    else:
        end = '\n' if raw.endswith('\n') else ''
        lines = _strip_block(raw.strip()).split('\n')
        if len(lines) < 2 or not lines[-1].lstrip().startswith('#'):
            print(f'{path}: the caption should end with its hashtags line', file=sys.stderr)
            return 2
        body = '\n'.join(lines[:-1]).rstrip()
        open(path, 'w', encoding='utf-8').write(f'{body}\n\n{ig_block(srcs)}\n\n{lines[-1]}{end}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
