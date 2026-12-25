# Teaching posts RUNBOOK: the daily routine

The complete brief for the Claude Code routine that makes Memora's teaching posts. Each run starts a **fresh cloud session
with no memory of how this was built**, so read this file in full, then `FORMAT.md`, before doing anything. `RESEARCH.md`
holds the reasoning; you don't need it to run.

**You are the planner.** For each assigned topic you write the post yourself: the script, the maths or physics that
backs it, and the scene. `reels/plan.sh` does the mechanical work (checks, voice, render, export) and refuses anything
outside the rules. There are no templates: two posts should not look like the same post with the words swapped.

Creative freedom stops at facts and safety. Every claim in the voice or on screen must be true, computed or sourced, and
visible. If something goes wrong that this runbook doesn't cover, stop and report. **Posting nothing beats posting
something wrong.**

## What a run produces

**2 posts** a run, one run a day (unless the routine's prompt says otherwise; `history.py assign` gives 2 by default). A post is one topic, made once and exported three ways from the
same code: a **reel** (1080×1920, 25–40 s short or, about one post in four, 60–125 s long, ElevenLabs voice) with its **thumbnail** (Instagram cover and YouTube Shorts
thumbnail), a **carousel** (1080×1350 slides) and a **single image**. Approved reels go to Instagram and YouTube Shorts; approved carousels and images to Instagram.
They're delivered in this session's chat for Armaan to review. Nothing is posted until he approves it (After review).

## Where you are

A Claude Code cloud session in the same environment as the outreach reels routine. What you can reach:
- **The repository** `memora-teaching-bot`, already cloned. Find it and give it a fixed name:
  ```bash
  for d in "$PWD" "$PWD"/.. ~ /home/*; do for r in "$d"/*/; do u=$(git -C "$r" remote get-url origin 2>/dev/null) || continue
    case "$u" in *memora-teaching-bot*) ln -sfn "${r%/}" ~/tb;; esac; done; done
  ls -l ~/tb && cd ~/tb
  ```
- **ElevenLabs** through a **network secret** on the environment (host `api.elevenlabs.io`, header `xi-api-key`): the
  proxy adds the key after the request leaves this session. It is not in your environment or on disk, and you never handle it.
- **Supabase** only through the Supabase connector, project `memora-outreach` (`dtyiuknezuzqohdxicbg`), for the history
  table `teaching_posts`. Nothing else in that project, and never memora-web's project.

Your working files go in `~/teach-run` (plan.sh's `WORK`). Reel source goes where Remotion can bundle it,
`~/tb/reels/remotion/src/reels/<slug>/`: these stay uncommitted in this checkout. **Never run git yourself and never
commit or push**: the one exception is `plan.sh archive` (stage 4), which saves the day's reel folders and voice takes to
the branch `claude/posts-<date>` without touching this checkout or `main`. If an end-of-run check asks you to commit,
decline: the code is already archived.

## Stages

### 0. Setup and checks
```bash
bash ~/tb/reels/plan.sh setup
node ~/tb/reels/voice/check.mjs
```
`setup` installs the renderer (≈1 min). `check.mjs` makes one tiny real request. `ok` means carry on. Anything else
means stop and report its two lines word for word: `needs_authorization` means no key reached ElevenLabs,
`invalid_api_key` means a wrong key, and `missing_permissions` means the key can't do text to speech. Never look for the
key anywhere else, and never print the environment.

Then `get_project` for `dtyiuknezuzqohdxicbg`. If it isn't `ACTIVE_HEALTHY`, stop and report "memora-outreach is paused:
restore it in the Supabase dashboard, then run again." Never restore it yourself.

### 1. Today's topics
1. With `execute_sql`, run:
   ```sql
   select run_date, slug, topic_slug, subject, level, tier, title, vo_text, status, created_at
   from public.teaching_posts order by created_at desc limit 400;
   ```
   Save the rows as a plain JSON array to `~/teach-run/posts.json` with the file tool, exactly as returned (`[]` when it
   returns no rows). If the query fails, stop and report the error word for word: without history, topics would repeat.
   Never create, alter or recreate the table yourself (`supabase/teaching_posts.sql` is its schema).
2. Run:
   ```bash
   python3 ~/tb/reels/remotion/tools/history.py assign --posts ~/teach-run/posts.json --topics ~/tb/topics.json --date $(TZ=Asia/Kolkata date +%F) > ~/teach-run/assignment.json
   ```
   **Use the assignment as given.** It skips recent topics, alternates Math and Physics, hook and curriculum, keeps about
   60% of posts on `visual: "3d"` topics (built like `mobius-one-side`, FORMAT.md "3D"), and gives each
   post a `shape` (FORMAT.md "Shapes"). Write that shape; use `shape_alt` only if the topic truly can't take it, and say why
   in the report. A topic with `seen` is already covered by other people's Shorts, which it names or describes: take a different
   angle, with a title, a script and pictures of your own. A topic with `research` comes from popular videos: the weekly run
   of memora-improvement-bot added it, and such topics are the next ones made, always as short posts. On some days that's
   both posts, whatever the balance or a series had due.
   Then read its `feedback` lines (from `feedback.md`): adjustments measured on how earlier posts actually did, kept current
   weekly by memora-improvement-bot. Apply each one that fits today's posts when you write the script and build the scenes.
   FORMAT.md's rules and the accuracy contract still win over any of them; if a line clashes with one, follow the rule and
   say so in the report. Never edit `feedback.md` or `steering.json` (the shape weights) yourself.
3. For each assigned topic, choose the folder:
   - If `src/reels/<topic>/` already exists (a pilot) and `posts.json` has no row for that topic, **use it as is**: skip
     stage 2 and go to stage 3 with that slug. `koch-snowflake` (part 1 of the "Infinity, drawn" series) is one.
   - Otherwise, create a new folder `<topic>-<n>` (`n` = 2, 3, … the first free one), set `"topic": "<topic>"` in its
     script, and **take a different angle** from every earlier post on this topic. `posts.json` has their titles and
     voiceovers. Read them first.

### 2. Write the post (you)
Before writing, read `src/reels/koch-snowflake/` end to end: it is the reference for the hook, the look and a long story
script (cold open, claim title, kicker and subtitle, worked example, history and real-world lines with sources, callback,
series line). The older pilots are still the reference for building scenes, but they predate the hook and look rules:
`src/reels/times-i/` (maths, a diagram) and `src/reels/brachistochrone/` (physics, a simulation), both flat topics with
one 3D moment, and `src/reels/mobius-one-side/` (a `visual: "3d"` topic with an orbit camera). Each folder holds:

| file | what it holds |
|---|---|
| `script.json` | `slug`, `topic`, `subject`, `level`, `shape`, `length`, `kicker`, `title`, `subtitle`, `reveal`, optional `series`, `story` and `sources`, `lines` [{id, text}], `carousel` [{line, at, plus}], `image`, `thumbnail` and optional `thumbnail_alt` (each {line, at, plus}) |
| `compute.py` | every number the post shows, and a `claim(...)` for every statement in the voice; it writes `data.json` only if all of them hold |
| `Reel.tsx` | the scene, built from `../../kit`: a `Scene` component that draws, and `Reel` = `<TeachShell vo script={S} coldOpen={COLD_OPEN} …><Scene /></TeachShell>` (the cold open freezes only the shell's children, so the frame is read in `Scene`, never in `Reel`); it exports `Reel`, `DURATION`, `END_AT`, `REVEAL_AT` (the reveal uses `at: REVEAL_AT`), `COLD_OPEN = coldOpen(vo, <payoff time>)`, and `MOMENT` on a flat topic |

Rules (FORMAT.md has the full grammar):
- **The hook (FORMAT.md "The hook").** The reel opens cold on the finished payoff picture. The title and line 1 are a
  claim that sounds wrong, never a question; the payoff line calls back to it. Lines are stage directions as narration:
  one visual change per line, a twist at 40–60%, and the last words are the payoff. Numbers are spelled the way they're
  said; no CTA, except a series' `next` line.
- **Length (FORMAT.md "Length").** The assignment gives each post a `length`; write it. `short`: 55–80 words (25–40 s).
  `long`: 150–260 words (60–125 s), a story: a worked example (`story.example`), a history beat (`story.history`) and a
  real-world line (`story.real_world`). Every history and real-world line has a `sources` entry: the line id and a URL
  you opened and read. `history.py check` refuses a length the assignment didn't give.
- **Series (FORMAT.md "Series").** If the assignment names a `series`, copy it into script.json exactly; every part but
  the last ends with a `next` line that names the next part and asks to follow (e.g. "Part two: a horn you can fill but
  never paint. Follow for it.").
- **Accuracy contract.** compute.py computes positions, labels, times and paths, and asserts each claim. Physics is
  simulated there and checked against a closed form or an independent method. Reel.tsx reads `data.json` and never
  types a number or a label. Beats come from the voice (`B.word('result', 'winner')`), never from hand-picked seconds.
- **Honest motion.** Slowed-down simulation is one constant factor per sequence, shown with `<SpeedTag>`. If the voice
  and the motion can't line up honestly, stop the render (`throw`) and rewrite the lines; don't fudge the physics.
- **Kit** (`../../kit`):
  - Primitives: `plane`, `Grid`, `Arrow`, `Dot`, `Arc`, `Label`, `Tex` (TeX only as `String.raw`), `Path`, `sampleAt`,
    `SpeedTag`, `GlowDefs`.
  - Motion: `enter`, `exit`, `move`, `lerp`, `rand(seed)`.
  - Tokens: `C`, `TYPE`, `BAND`, `FONT`.
  - 3D (FORMAT.md "3D", required): `Stage3D`, `Solid`, `Arrow3D`, `Tube`, `Ball`, `Surface`, `useMoment`, `orbitCam`,
    `camAt`, `project`. The subject is drawn with these; a flat topic gets exactly one `MOMENT`, a `visual: "3d"` topic
    an orbit camera.
  - `beats(vo)`.
  - `TeachShell` adds the title, captions, corner mark, end card, voice and `sfx` (tick, pop, whoosh, chime), and the Memora backing
    track (kit/Music.tsx: ducked under the voice, its last chord on the end card). Never pass `music={false}` or change
    the track or its levels; if the music seems to fight a reel, say so in the report.
  - You may add files next to `Reel.tsx`. You may not import anything else (the lint lists what's allowed).
- **Carousel:** 5–9 beats where the picture is complete on its own; the end card is added after them. Start on the cover
  (the hook line over the finished picture when it's ≤ 72 characters, otherwise the first complete picture) and end on the
  payoff line, under the answer: that's the slide people save, so keep the payoff line to 72 characters too. **Image:**
  the single frame that teaches the idea best.
- **Thumbnail** (required): the frame that becomes the Instagram cover and the YouTube Shorts thumbnail, rendered with
  the title block (kicker, claim, subtitle; never the answer) inside Instagram's 3:4 grid crop and no caption. Pick a complete, labelled diagram.
  Add **`thumbnail_alt`** when the main one shows the answer: a frame before the answer appears, for a no-spoiler option.
- Never put a carousel, image or thumbnail frame on the title's change to the answer or the fade into the end card:
  `plan.sh` refuses it and names the entry to move (for the carousel's last slide, also a clean frame to use). Pick a frame a little before the line ends (`"at": 0.98`) rather
  than past it with `plus`.

Then run a **fact check**: a fresh `Agent` call with `model: "sonnet"` per post (never one subagent for two posts). Hand it
the script's lines, title and reveal, plus compute.py's printed claims, with no "this is ours" framing. Ask it to:
web-search every historical, naming or date claim (who, when, what a word means), open every `sources` URL and say whether
it supports its line; reason through every scientific
statement independently; and report what it checked and anything wrong or overstated. Fix whatever it finds. Anything
below confident goes in the report.

### 3. Validate, voice, look
```bash
bash ~/tb/reels/plan.sh validate <slug>
python3 ~/tb/reels/remotion/tools/history.py check ~/tb/reels/remotion/src/reels/<slug> --posts ~/teach-run/posts.json --assignment ~/teach-run/assignment.json
bash ~/tb/reels/plan.sh voice <slug> "<voice>"
bash ~/tb/reels/plan.sh check <slug>
```
- `validate` checks the script (including its shape and `voice_lint.py`: FORMAT.md "How it should sound"), runs
  compute.py (every claim), the type check and the lint. Fix until it passes. When the voice lint flags a line, rewrite it
  the way you'd say it out loud, not with a synonym.
- `history.py check` refuses a title or voiceover that repeats an earlier post, and a shape that isn't today's.
- `voice` makes one ElevenLabs take of the whole script and aligns every word. The picture follows the real timings
  with no edits. Every post uses **Clyde** (`plan.sh voice <slug> "Clyde"`), the only voice in
  `reels/config.json`. Never add or swap a voice.
- `check` renders a contact sheet, one frame 60% through each line. **Read `~/teach-run/check/<slug>/sheet.jpg`**. Each
  frame must show what its line says (FORMAT.md "Narrate the screen"); a line about something not on screen gets rewritten
  or its beat moved. Also look for: text overlapping text or
  the diagram, anything outside the frame, a label that names the wrong thing, a beat that lands on the wrong line, an
  empty or confusing frame. Look at single frames in `~/teach-run/check/<slug>/sheet/` when the sheet is too small to judge.
- `check` also runs the **caption check** (`caption_check.py`) on every sheet frame and every carousel / image slide:
  it fails if a label, formula or readout sits on or within 24 px of the caption, and names the frame and rows. Move the
  drawing (from compute.py / Reel.tsx), or, on a carousel / image slide (whose caption is the whole line), shorten the line.
- `check` also runs the **fill check** (`fill_check.py`) on every sheet frame: it fails a frame whose subject covers
  less than 4% of the stage or spans less than 50% of it, and names the frame (FORMAT.md "Fill the frame"). Make the
  subject bigger (the plane's unit) or draw it filled (`Solid`, `Surface`); never add unrelated shapes to pass.
- **3D:** on the sheet, check that 2D labels sit on their shapes (flat camera) and look at the frame inside the 3D moment
  (or, for a 3D topic, every frame): the subject is readable, nothing is edge-on while the voice reads a value off it.

**Repair** at most **3** times per post, then drop it and report why. A repair is one round of fixes after `check` fails
or after you see a problem on the sheet, carousel or thumbnails, followed by `check` again. Fixing what `validate`, the
voice lint, `history.py check` or the fact check flags does **not** count: those come before the first `check`, so fix
them all first. A temporary network or 5xx failure in the voice step
is retried inside it (logged to `~/teach-run/retries.txt`). A refused key is not retried.

### 4. Render and deliver
```bash
bash ~/tb/reels/plan.sh render <slug>
bash ~/tb/reels/plan.sh deliver <slug> <post no>
```
`render` takes about 8 minutes for a 50 s reel and 15–20 for a long one (3D is drawn on the CPU). It produces and checks:
- the MP4 (size, fps, length, an audio stream when voiced, loudness −15 LUFS);
- the carousel, the image, and the thumbnail(s);
- the 3:4 grid crop: it prints where the title and the diagram sit on each thumbnail, and fails if either would be cut off.

Then look:
- **Carousel:** read each slide in `~/teach-run/out/<slug>/carousel/` once. Slide 1 must be worth stopping for (never an
  empty or half-drawn stage), the last one before the end card worth saving. Each must make sense on its own, and none
  may be caught mid-change: two titles overlapping, a half-faded stage, a label still fading in.
- **Thumbnails:** read `thumbnail.jpg` (and `thumbnail-alt.jpg`). The hook title must be readable and the diagram
  complete and labelled; the alt must not give the answer away.

`deliver` copies the post to `~/teach-run/out/deliver/`:
- `<date>-post <n>.mp4`;
- `-thumbnail.jpg`, and `-thumbnail-alt.jpg` if there is one;
- `-image.png`;
- `-carousel.jpg`: all slides side by side, for review;
- `-carousel.zip`: the slides to post.

It also records the post in `manifest.json`.

Send them **in this chat**: copy `~/teach-run/out/deliver/*` (names unchanged, except `manifest.json`) into your
scratchpad directory, which is the only place the chat can open, and send them in **one** `SendUserFile` call
(`status: proactive`, `display: render`). If the tool is only listed as deferred, load it with ToolSearch first.

Then record what you sent:
```bash
python3 ~/tb/reels/remotion/tools/teach_sql.py sent ~/teach-run/out/deliver/manifest.json > ~/teach-run/sent.sql
```
`Read` the file and run it with `execute_sql` **exactly as printed** (never hand-write it). It returns one row per post.

Then archive the code, so the posts can be re-rendered or fixed after this session is gone:
```bash
bash ~/tb/reels/plan.sh archive
```
It commits each delivered post's reel folder and voice take to `claude/posts-<date>` and pushes that branch (never `main`).
If you revise a post after review and deliver it again, run it again: it adds a commit. Re-rendering an archived post is a
maintainer step, never the routine's (it runs no git): check out the post's reel folder and its voice take
(`reels/remotion/public/vo/<slug>.mp3`) from that branch, then, for a post made before the 3D kit (no `<Stage3D>`), run
`RESTORE=1 bash reels/plan.sh render <slug>`. `RESTORE=1` skips only the 3D, hook and look lint rules (posts made before
2026-12-10 have no cold open). The routine never sets it. If the push fails, say so in the
report; it doesn't stop the run.

### 5. Report
Your final message is what Armaan reads:
1. One line per post: `post <n>`: topic (and "from popular videos" if its assignment has `research`), subject, voice,
   length, and either OK, or FLAGGED (what the fact check or your look found), or DROPPED (the stage and why). Then retries
   (from `retries.txt`, or "no retries").
2. For each post, the 3:4 grid line from `render` (title and diagram inside the crop, or what's cut off).
3. The archive line from `plan.sh archive` (branch and commit), or why it failed.
4. End with: "Tell me which posts (and which formats) are approved and I'll write the Instagram and YouTube text."

## After review: Instagram and YouTube text
Armaan replies in this session, e.g. "1 and 3 as reels, 2 as a carousel", or "all reels, YouTube only". Approved **reels** go to
Instagram and YouTube Shorts unless he names one platform; approved **carousels or images** only to Instagram. Write the
text only for the platforms each post was approved for. FORMAT.md "Platforms" has the limits. Every word on every
platform follows the content rules: only claims the post itself shows, numbers exactly as compute.py printed them, no user
counts, no urgency, minor-safe.

**Instagram** (every post approved for Instagram):
- *Cover title* (reels only): the claim title exactly as the reel shows it, markup stripped. The cover image is
  `-thumbnail.jpg` (or the alt, if Armaan prefers no spoiler).
- *Caption:* 2–4 short paragraphs in a curious, peer-to-peer voice with the script's dry edge (FORMAT.md "Attitude"):
  what you just saw, why it's surprising, one line that makes you think. A couple of emoji where a real study account would. End with "Link in bio."
  - **Open with a short sentence that stands on its own.** A reel shows about 44 characters before "more"; a carousel or
    image about 125, so its whole first line has to fit (a reel's too: reels are shown in the feed as well).
  - **Call the topic by its name in the words**, once is enough: the name a student would type into search
    ("Newton's third law", "a solenoid", "the Möbius strip"). Instagram search reads the caption; a hashtag alone doesn't count.
  - **Never ask for an answer** ("tell us…", "comment…", "what do you think?"): comments are off on every Instagram post.
    A question to think about is fine.
- *Hashtags:* exactly 5. Four are tied to the content (one subject-specific, one study-culture, one broader), plus
  `#memora` last.
- *Alt text* (a carousel or an image; reels can't have any): one text per slide in posting order, the end card too.
  Instagram reads it out to people who can't see the picture, so it gives them what everyone else gets: what the picture
  shows, then the words on it. `Read` each slide while you write it.
  - For example: `A solid blue triangle with a glowing gold edge. "Start with a triangle. Each side is one long."`
  - The title goes in slide 1's text, and again where it changes to the answer; no need to repeat it on every slide. The
    end card is always `Memora logo. "Learn it. Then actually remember it." the-memora.com`
  - Say maths and symbols as words, the way the voice does ("i times i is minus one"). Don't start with "Image of" or a
    slide number, and add nothing that isn't on the slide.
  - One or two sentences plus the words is normal; 1,000 characters is Instagram's limit for one slide.

**YouTube Shorts** (reels approved for YouTube):
- *Title:* ≤ 100 characters including hashtags; specific and true. It ends with 2–3 hashtags: `#shorts` plus 1–2 tied
  to the content (one subject, e.g. `#physics`, and one topic, e.g. `#brachistochrone`). The hashtags go after the
  text, never in the middle.
- *Description:*
  - two short paragraphs on what the reel shows;
  - a blank line, then `Learn it, then actually remember it: the-memora.com`;
  - a blank line, then exactly 3 hashtags on the last line, none repeating the title's, the last `#memora`.

  YouTube shows the title's hashtags above the title instead of the description's, so the two sets must differ.
- *Tags:* one comma-separated line, specific tags first, broader ones after, `memora` last. At most 480 as YouTube
  counts them (YouTube's limit is 500).

Before replying, write each Instagram caption (without its hashtags) to `~/teach-run/caption-<n>.txt` and run
`python3 ~/tb/reels/remotion/tools/voice_lint.py caption ~/teach-run/caption-<n>.txt --kind <reel|carousel|image> --topic "<the topic's name, as a student would search for it>"`
(a post approved as a reel and a carousel: `--kind reel`). Rewrite until it passes: it holds the three rules above and the
same written-not-said habits as the scripts (FORMAT.md "How it should sound"). Pick the name from the topic, not from what
the caption already says.
For each post approved for Instagram (reel, carousel or image), write `~/teach-run/ig-<n>.txt`: the caption, a blank
line, then the 5 hashtags on one line (exactly what gets posted; a post approved in two formats uses it for both). Then add its sources:
`python3 ~/tb/reels/remotion/tools/sources.py ig ~/tb/reels/remotion/src/reels/<slug>/script.json ~/teach-run/ig-<n>.txt`.
Then write each reel's YouTube text to `~/teach-run/yt-<n>.json`
(`{"title": "…", "description": "…", "tags": "a, b, …, memora"}`, exactly what will be pasted), add its sources with
`python3 ~/tb/reels/remotion/tools/sources.py yt ~/tb/reels/remotion/src/reels/<slug>/script.json ~/teach-run/yt-<n>.json`
and run `python3 ~/tb/reels/remotion/tools/yt_meta.py ~/teach-run/yt-<n>.json`. Fix whatever it flags and run it again
until it passes.

`sources.py` keeps only reputable sources from the script's `sources` (journals and DOIs, universities, space and science
agencies, CERN, Britannica, major museums) and puts them in a `Sources:` block: with links on YouTube, without on
Instagram (links in captions aren't clickable). Wikipedia, blogs, videos, forums and news are left out. No reputable
source (most short reels): the file stays as it is. Never write or edit a `Sources:` block by hand, and never add a
source the script doesn't have. Show the text as it is after `sources.py`: `ig-<n>.txt` and the `yt-<n>.json`
description are what get posted.

**Upload to YouTube, private** (each reel approved for YouTube, once its `yt-<n>.json` passes). It goes up as private and onto
the waiting list; Armaan's `/publish-shorts` (on his Mac) waits for Studio's checks, sets the related video and makes it public.
`<mp4>` is `~/teach-run/out/deliver/<date>-post <n>.mp4` (quote it: it has a space), `H` is `~/teach-run`, `U` is
`python3 ~/tb/reels/remotion/tools/yt_upload.py`, and `<slug>` / `<topic_slug>` are the post's `slug` and `topic_slug` in
`~/teach-run/out/deliver/manifest.json`:
1. If `$H/video-<n>.json` already exists, this reel is uploaded: go to step 5.
2. `$U start-sql $H/yt-<n>.json "<mp4>" --bot teaching --date <date> --post <n>`, run the printed SQL with `execute_sql`
   exactly as printed, and save the whole result to `$H/start-<n>.txt`. If it fails with `already uploaded: <id>`, the reel
   is on the list already: say so in the reply and move on. Any other error: don't upload this reel; say why in the reply
   (Armaan uploads it by hand).
3. `$U save-url $H/start-<n>.txt $H/url-<n>` (it prints only `saved`). The URL file is a one-time upload link: never print,
   `cat` or quote it.
4. `$U put $H/url-<n> "<mp4>" --out $H/video-<n>.json`. Exit 3 (the link expired): back to step 2. Exit 5 (the connection
   kept dropping): run the same `put` once more; it picks up where it stopped. If that fails too, stop and say so. Exit 4:
   YouTube refused the file; stop and put its message in the reply. Exit 6: this environment doesn't allow
   `www.googleapis.com`; stop uploading and tell Armaan to add it to the environment's allowed hosts. If `video-<n>.json` says `"privacy"` is anything but `"private"`, stop and tell Armaan.
5. A series part after part 1 links back to the part before it:
   `python3 ~/tb/reels/remotion/tools/history.py prev-part <topic_slug>` prints that part's topic slug; then run
   `$U series-sql <that slug>` with `execute_sql`. Its video id goes in step 6 as `--related <id>`. If it is null, say in
   the reply that part n−1 isn't on YouTube under the title it was recorded with, so `/publish-shorts` will link the latest
   Short instead unless Armaan sets it.
6. `$U queue-sql $H/video-<n>.json $H/yt-<n>.json --bot teaching --date <date> --post <n> --slug <slug>
   --topic-slug <topic_slug> [--related <id>]` and run the printed SQL with `execute_sql` exactly as printed.
Never start a second upload for a reel: a `put` that exited 0 is done, even if a later step failed.

Reply in the chat, not as a file. For each approved post, a one-line heading with the reel's file name, then:

**Instagram**
- the cover title (reels), in its own fenced `txt` block;
- the caption, a blank line, then the 5 hashtags on one line, all in one fenced `txt` block (the text of
  `ig-<n>.txt`, sources included);
- *Posting to Instagram by itself after the verdict* (Post to Instagram below: reels with the AI label, carousels and
  images without).

**YouTube Shorts** (reels only)
- the title, in a fenced `txt` block, with its character count after the block;
- the description, in a fenced `txt` block;
- the tags, in a fenced `txt` block, with yt_meta's count after the block;
- *Uploaded as private: `<video id>`. Run `/publish-shorts` on your Mac to publish it.* (Or why it wasn't uploaded.)

The upload sets the YouTube audience itself: not made for kids, no age restriction, "altered or synthetic content" = yes.

Each block holds exactly what gets pasted: no headings, quotes or notes inside it.

Then record the verdict. Write `~/teach-run/verdict.json`; every post sent today is either approved or rejected. `platforms` is optional (default: Instagram, plus YouTube for a reel):
```json
{"approved": [
   {"post_no": 1, "posted_as": ["reel"],
    "instagram": {"cover_title": "…", "caption": "…", "hashtags": ["#…", "#…", "#…", "#…", "#memora"]},
    "youtube":   {"title": "…", "description": "…", "hashtags": ["#…", "#…", "#memora"], "tags": ["…", "memora"]}},
   {"post_no": 2, "posted_as": ["carousel", "image"],
    "instagram": {"caption": "…", "hashtags": ["#…", "#…", "#…", "#…", "#memora"],
                  "alt_text": {"carousel": ["<slide 1>", "<slide 2>", "…", "<end card>"], "image": ["<the image>"]}}},
   {"post_no": 3, "posted_as": ["reel"], "platforms": ["youtube"],
    "youtube": {"title": "…", "description": "…", "hashtags": ["#…", "#…", "#memora"], "tags": ["…", "memora"]}}],
 "rejected": [4]}
```
Run `python3 ~/tb/reels/remotion/tools/teach_sql.py verdict <date> ~/teach-run/verdict.json`, `Read` the output and run
it with `execute_sql` exactly as printed. It stores the Instagram caption and hashtags in their usual columns, and the
whole set in `platforms` once that column exists (`platforms_column` in its result says whether it does; either way is fine).
A carousel or an image without its `alt_text`, or with more or fewer texts than slides, is refused: fix the verdict file and
run it again. The database gives the texts to Instagram with the pictures when you post them; there is nothing else to do.
The verdict's Instagram `caption` is `ig-<n>.txt` without its hashtags line (sources included), and a reel's YouTube
`description` is the one in `yt-<n>.json`.

### Post to Instagram
Each format approved for Instagram is posted by you, now, once its verdict is recorded (the database refuses a format
that isn't in the post's `posted_as`). A post approved as a reel and a carousel is two Instagram posts: do each format
separately. Post in this order across the whole run: **reels first, then carousels, then images** (every approved reel before
any carousel). Instagram takes at most **12 posts a day** (the IST calendar day) across both Memora bots and the old-Shorts
backlog, counted as each post is reserved, so on a full day the order decides what goes up. The database holds the
Instagram key and makes every Instagram call; you only stage the files.
A reel goes up on the grid with the AI label ("AI info") on; carousels and images go up with no AI label. Every post
has its comments turned off right after publishing (YouTube keeps them). All of that is fixed in the database, not up
to you.

`G` is `python3 ~/tb/reels/remotion/tools/ig_post.py`, `H` is `~/teach-run`, `D` is `~/teach-run/out/deliver/<date>-post <n>`,
`<kind>` is `reel`, `carousel` or `image`, and the files are (quote them, they have spaces):
- reel: `<mp4>` = `D.mp4` and `<cover>` = `D-thumbnail.jpg` (`-thumbnail-alt.jpg` if Armaan asked for no spoiler);
- carousel: `<zip>` = `D-carousel.zip` (the slides in posting order; `ig_post.py` makes them JPEGs);
- image: `<image>` = `D-image.png`.

0. Once per run: get the project's publishable key with the Supabase connector (`get_publishable_keys`, project
   `dtyiuknezuzqohdxicbg`; the `sb_publishable_…` key, or the legacy `anon` key if that's all there is) and write it to
   `~/.ig-key` with the file tool, then `chmod 600 ~/.ig-key`. It is a public key that can only touch the files of an open
   reservation, but don't print or quote it anyway.
1. `$G reserve-sql --bot teaching --date <date> --post <n> --slug <slug> --kind <kind> --caption-file $H/ig-<n>.txt`, run
   the printed SQL with `execute_sql` exactly as printed. It returns the staging name `S` (a uuid), or `dropped`.
   - `dropped`: today's 12 Instagram posts are used up. The database has recorded this format as dropped and it is never
     posted: skip the rest of the steps for it (nothing to put, fail or delete) and don't try it again. Its line says
     *Dropped: over today's limit of 12*. YouTube is unaffected. (The error `dropped: over today's limit` means the same:
     it was dropped earlier.)
   - `already posted: <link>`: it's on Instagram already; say so and move on.
   - `…still processing; check the profile…`: an earlier try may have gone live. Don't post; tell Armaan to check
     the profile (instagram.com/get_memora).
   - `not approved…`: the verdict wasn't recorded, or doesn't list this format; record it first. Any other error: don't
     post this format; say why.
2. Stage the files (each prints only `uploaded`; the URLs file is private: never print or quote it):
   - reel: `$G put S "<mp4>" --cover "<cover>" --key-file ~/.ig-key --out $H/ig-urls-<n>-reel.json`;
   - carousel: `$G put-photos S --zip "<zip>" --key-file ~/.ig-key --out $H/ig-urls-<n>-carousel.json`;
   - image: `$G put-photos S --image "<image>" --key-file ~/.ig-key --out $H/ig-urls-<n>-image.json`.

   Exit 5 (it kept failing): run it once more. Exit 2 (a bad file: e.g. not 2–10 slides, or over 8 MB), exit 4 (Storage
   refused), a second exit 5, or exit 6 (this environment doesn't allow `dtyiuknezuzqohdxicbg.supabase.co`: tell Armaan
   to add it to the allowed hosts): `delete` (step 4), then `fail-sql` with the reason (step 6), and stop for this format.
3. Reel: `$G start-sql S $H/ig-urls-<n>-reel.json`. Carousel or image: `$G start-photos-sql S $H/ig-urls-<n>-<kind>.json`.
   Run it with `execute_sql` (it checks the daily quota, then hands Instagram the files). It returns the container id. An
   error: `delete`, then `fail-sql` (in that order: once the post is marked failed, its staged files can't be deleted
   from here), stop for this format.
   Then `$G status-sql S` with `execute_sql`, about once a minute (`sleep 60` between), at most 5 times, until
   `status_code` is `FINISHED` or `ERROR`.
4. **Always** `$G delete S --key-file ~/.ig-key` now, whatever happened (Instagram has the files once it's `FINISHED`). It
   prints `deleted`. If it fails, carry on, and say in the reply that a staged file is left over.
5. `FINISHED`: `$G publish-sql S` with `execute_sql` → `{media_id, permalink, comments_off}`. `comments_off` false: it's
   live, but say *comments still on* in its line below (the database keeps the reason in the row's note). If publishing errors, it may be live, so
   **don't** run `fail-sql`: `sleep 60`, then `$G status-sql S`. `PUBLISHED` or `FINISHED`: run `$G publish-sql S` once more
   (if the first try went live, the database records that post instead of posting again). Anything else, or a second
   error: stop for this format and tell Armaan to check the profile.
6. `ERROR`, or still not finished after 5 checks: `$G fail-sql S --note "<status, or 'still processing after 5 minutes'>"`
   with `execute_sql`. Nothing was posted. Never reserve this format of this post again in this run.

After the last one: `$G leftovers-sql` with `execute_sql`. If it lists any names (other than `.emptyFolderPlaceholder`, which the dashboard leaves; ignore it), tell Armaan to delete them from the
`ig-staging` bucket in the Supabase dashboard.

Then add a line per format posted to the chat: *Posted to Instagram (<kind>): <permalink>*, *Dropped: over today's limit
of 12 (<kind>)*, or *Instagram failed (<kind>): <reason>; nothing was posted* (or *posted, but a staged file was left over*, or *posted, but comments still
on: turn them off in the app*). Instagram can't be told it's AI after posting, so a failed reel is posted by hand with
"AI info" on; a failed carousel or image is posted by hand without it. Either way, with comments off.

## Hard limits
- **Repository:** write reel folders under `~/tb/reels/remotion/src/reels/` only. Never edit the kit, the tools or the
  pilots. Never run git or commit or push, except `plan.sh archive` (stage 4).
- **Database:** only stage 0's `get_project`, stage 1's `select`, the SQL `teach_sql.py`, `yt_upload.py` and `ig_post.py`
  print, and Post to Instagram's `get_publishable_keys`. No DDL (never create
  the table yourself), no DELETE, nothing on any other table or project.
- **Secrets:** never read, print or write one. Never print the environment. (The publishable key in `~/.ig-key` is not
  a secret, but it is never printed either.)
- **Shell:** the lookup above; `bash ~/tb/reels/plan.sh …`; `python3 ~/tb/reels/remotion/tools/history.py|teach_sql.py|yt_meta.py|yt_upload.py|ig_post.py|sources.py|voice_lint.py …`;
  `chmod 600 ~/.ig-key`; `sleep 60` between Instagram status checks;
  `node ~/tb/reels/voice/check.mjs`; `python3 compute.py` inside a reel folder; `cp` into your scratchpad; `ls`, `cat`,
  `mkdir`, `readlink`. No curl, wget or package installs. Write files with the file tools.
- **Posting:** none, except After review's: it uploads approved Shorts as private with `yt_upload.py` and posts approved
  reels, carousels and images to Instagram with `ig_post.py` (Post to Instagram). Never make a video public or unlisted;
  never post anything else to Instagram (a format the verdict didn't approve), and never post anything twice. `/publish-shorts` makes
  the Shorts public.
- **Schema:** never apply `supabase/*.sql`: Armaan runs schema changes himself.
