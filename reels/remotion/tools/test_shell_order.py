"""TeachShell paints the title after the scene, so a cover title (which sits over the top of the stage) is never
drawn under the diagram. Run: cd reels/remotion/tools && python3 -m pytest test_shell_order.py -q"""
import os, re

SRC = open(os.path.join(os.path.dirname(__file__), '..', 'src', 'kit', 'chrome.tsx')).read()


def test_title_painted_after_scene():
    body = SRC[SRC.index('export const TeachShell'):]
    assert re.search(r'\{children\}[\s\S]*<Title\b', body), 'render <Title> after {children} in TeachShell'
