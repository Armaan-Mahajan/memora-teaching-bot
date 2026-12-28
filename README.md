# memora-teaching-bot

> **Retired on 28 December 2026.** Nothing runs from this repository anymore. Its topics and everything it had already
> covered moved to [memora-outreach-bot](https://github.com/Armaan-Mahajan/memora-outreach-bot), which makes all of Memora's
> posts now, in a new 3D style. The rest of this page describes the bot as it was.

The sister of [memora-outreach-bot](https://github.com/Armaan-Mahajan/memora-outreach-bot). Same job: reels, carousels and single images that grow Memora's Instagram. Different approach: instead of showing the app, each post **teaches one genuinely cool, visual idea in math or physics**, with Memora's mark in the corner and an end card at the close. 

Nothing here posts anything. Like the outreach bot, every output stops at a human for review.

## status

Pipeline complete and tested; it runs as a daily routine under `RUNBOOK.md` once that's scheduled. Two pilots render end to end:

- **`times-i`** (Math): "Why does i × i = −1?" Multiplying by i is a quarter turn.
- **`brachistochrone`** (Physics): "Which ramp is fastest?" Three frictionless ramps are raced in a real simulation; the
  cycloid wins, and balls released anywhere on it reach the bottom together.

Both are silent until the ElevenLabs step runs in the routine's environment, which has the voice key as a network secret.
Until then they use estimated timings, and the voice drops in with no scene edits.

What's here:

- **`RUNBOOK.md`**: the routine's brief: history, assignment, writing, fact check, voice, look, render, deliver, captions.
- **`FORMAT.md`**: the post grammar: frame layout, colors, script rules, timing, the accuracy contract, and honest physics.
- **`RESEARCH.md`**: how the channels we sit beside make their Shorts, tools, platform rules, and the engine tests.
- **`topics.json`**: an allowlist of about 220 maths and physics topics (hook and curriculum tiers; ages 13–18). Armaan
  approves additions, except those marked `research`: memora-improvement-bot's weekly run adds them itself, from popular
  videos, and they're the next ones made.
- **`reels/`**: `plan.sh` (the phases), `config.json` (voices, length, loudness), `voice/` (ElevenLabs check and one-take
  synthesis), and `remotion/` (the kit, the reels and the tools).
- **`supabase/teaching_posts_platforms.sql`**: adds a `platforms` column for each approved post's Instagram and YouTube
  text. Applied 2026-12-03 (the tools also work without it).
- **`supabase/teaching_posts.sql`**: the schema of the history table `teaching_posts` (applied). Every post sent for
  review is recorded there, and the verdict and caption are added after review.

## how a post is made

```
script.json ──► check_script ──► ElevenLabs one take ──► align_vo ──► vo.json ─┐   (estimate_vo until the take exists)
compute.py  ──► asserts every claim ──────────────────────────────► data.json ─┼──► Reel.tsx (kit) ──► MP4 + carousel + image
                 (any claim fails = nothing renders)                            ┘
```

1. **Script** (`src/reels/<slug>/script.json`): the hook title, the answer that replaces it at the end, the voiceover
   lines with ids, and which beats become carousel slides and the single image. `*accent*`, `_brand_` and `~wrong~`
   mark keywords.
2. **Compute** (`compute.py`): every coordinate, angle, label and simulated path the picture uses, plus a claim for every
   statement in the voice. Physics is simulated (RK4) and checked against closed forms or an independent method.
3. **Voice** (`vo.json`): one ElevenLabs take of the whole script, with every word aligned. Captions are word-timed and
   scene beats are keyed to words, so the picture follows the real voice with no edits.
4. **Scene** (`Reel.tsx`): draws the diagram only. `TeachShell` adds the title, captions, corner mark, end card, voice,
   sound effects and the Memora backing track (`kit/Music.tsx`, RESEARCH.md §6).
5. **Check and export**: a contact sheet to look at, the MP4 (checked, −15 LUFS), carousel slides cropped to 1080×1350,
   the single image, and the thumbnail: the Instagram cover and YouTube Shorts thumbnail. Approved reels go out on both
   platforms (FORMAT.md, Platforms).

## run it

```bash
bash reels/plan.sh setup
bash reels/plan.sh validate brachistochrone
bash reels/plan.sh check brachistochrone
bash reels/plan.sh render brachistochrone
```

`voice <slug> "<voice>"` needs the ElevenLabs key: a network secret in the routine's environment, or
`ELEVENLABS_API_KEY` locally. `deliver <slug> <n>` names the files for review. Outputs go to `$WORK`
(default `~/teach-run`).

Tools (`reels/remotion/tools/`):
- `check_script.py`, `lint_reel.py`: the rules.
- `estimate_vo.py`, `align_vo.py`: voice timing.
- `register_reels.py`: compositions from folders.
- `stills.mjs`: the contact sheet, carousel, image and thumbnails. It refuses any frame caught mid-transition, and a
  carousel that ends before the answer is up (`still_clashes.mjs`).
- `thumb_check.py`: the thumbnail must survive Instagram's 3:4 grid crop.
- `caption_check.py`: no label, formula or readout on or crowding a caption (sheet frames and every carousel/image slide).
- `finish_render.py`: render checks and loudness.
- `deliver.py`: files for review.
- `history.py`: topic and shape assignment, and the repeat check.
- `plan.sh archive`: each run's reel folders and voice takes go to a `claude/posts-<date>` branch, so a post can be re-rendered after its session is gone.
- `voice_lint.py`: refuses the habits that make a script read as LLM-written (FORMAT.md "How it should sound"); used on scripts, captions and YouTube text. For an Instagram caption it also checks the opening's length, that the topic is named in the words, and that nothing asks for comments.
- `teach_sql.py`: the history SQL, including the per-platform text of approved posts.
- `yt_meta.py`: checks a reel's YouTube Shorts title, description and tags against the limits.
- `synth_sfx.py`: the four sound effects.

## why Remotion (and not Manim)

Manim is what most math channels use, and it renders 2D faster and morphs LaTeX beautifully. Remotion won on everything else this bot needs: 3D with real bloom via three.js, KaTeX with no TeX install, captions, voice and brand code already built in the outreach bot, and one renderer for reels, carousels and images. The numbers are in RESEARCH.md §3. Remotion's license is free for individuals and teams of up to 3.
