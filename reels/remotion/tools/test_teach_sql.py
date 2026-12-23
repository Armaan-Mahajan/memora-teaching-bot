"""teach_sql.py verdict: a carousel or an image approved for Instagram is recorded with alt text for each of its pictures (the
database hands it to Instagram when the post goes up, instagram_publish.sql in memora-outreach-bot)."""
import json, os, re, subprocess, sys, zipfile

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
TAGS = ["#physics", "#mathtok", "#studytok", "#stem", "#memora"]
ALT = ['A solid blue triangle with a gold edge. "Start with a triangle."', "The same triangle with a smaller one on each side.",
       'Memora logo. "Learn it. Then actually remember it." the-memora.com']
YT = {"title": "t #shorts", "description": "d", "hashtags": ["#a", "#b", "#memora"], "tags": ["a", "memora"]}


def verdict(tmp_path, posted_as, alt=None, slides=None, **more):
    ig = {"cover_title": "t", "caption": "c", "hashtags": TAGS}
    if alt is not None: ig["alt_text"] = alt
    f = tmp_path / "verdict.json"
    f.write_text(json.dumps({"approved": [{"post_no": 1, "posted_as": posted_as, "instagram": ig, "youtube": YT, **more}]}), encoding="utf-8")
    if slides:     # as plan.sh deliver leaves it, next to the verdict
        d = tmp_path / "out" / "deliver"; d.mkdir(parents=True)
        with zipfile.ZipFile(d / "2026-12-24-post 1-carousel.zip", "w") as z:
            for i in range(1, slides + 1): z.writestr(f"{i:02d}.png", b"x")
        (d / "manifest.json").write_text(json.dumps({"date": "2026-12-24", "posts": [
            {"post_no": 1, "files": {"reel": "r.mp4", "carousel": "2026-12-24-post 1-carousel.zip"}}]}))
    return subprocess.run([sys.executable, os.path.join(HERE, "teach_sql.py"), "verdict", "2026-12-24", str(f)], capture_output=True, text=True)


def stored(p):
    """The platforms JSON the SQL stores, read back out of the statement."""
    assert p.returncode == 0, p.stderr
    lit = re.search(r"post_no = \$3' using (.*?), '2026-12-24', 1; end if;", p.stdout, re.S)[1]
    text = "".join(chr(int(c)) if c else s.replace("''", "'") for s, c in re.findall(r"'((?:[^']|'')*)'|chr\((\d+)\)", lit))
    return json.loads(text)


def test_the_alt_text_is_stored_with_the_verdict(tmp_path):
    alt = {"carousel": ALT, "image": ["All of it together: a snowflake with a gold edge."]}
    assert stored(verdict(tmp_path, ["reel", "carousel", "image"], alt, slides=3))["instagram"]["alt_text"] == alt


def test_only_what_goes_up_is_stored(tmp_path):
    alt = {"carousel": ALT, "image": ["All of it together: a snowflake with a gold edge."]}
    assert stored(verdict(tmp_path, ["image"], alt))["instagram"]["alt_text"] == {"image": alt["image"]}


def test_a_reel_needs_none(tmp_path):
    assert "alt_text" not in stored(verdict(tmp_path, ["reel"]))["instagram"]      # Instagram takes no alt text on reels
    assert "instagram" not in stored(verdict(tmp_path, ["reel"], platforms=["youtube"]))


@pytest.mark.parametrize("posted_as, alt", [(["carousel"], None), (["image"], None), (["reel", "carousel"], {"image": ALT[:1]}),
                                            (["image"], {"image": ALT[0]}), (["carousel"], ALT)])
def test_a_picture_without_alt_text_is_refused(tmp_path, posted_as, alt):
    p = verdict(tmp_path, posted_as, alt)
    assert p.returncode != 0 and p.stdout == "" and "post 1" in p.stderr and "alt_text" in p.stderr and posted_as[-1] in p.stderr


def test_the_delivered_deck_says_how_many(tmp_path):
    p = verdict(tmp_path, ["carousel"], {"carousel": ALT[:2]}, slides=3)      # the end card forgotten
    assert p.returncode != 0 and p.stdout == "" and "2 texts for 3 images" in p.stderr


def test_a_late_verdict_without_the_files_still_counts_as_one(tmp_path):
    assert len(stored(verdict(tmp_path, ["carousel"], {"carousel": ALT}))["instagram"]["alt_text"]["carousel"]) == 3
