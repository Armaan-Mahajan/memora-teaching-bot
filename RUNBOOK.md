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

**2 posts** (unless the routine's prompt says otherwise). A post is one topic, made once and exported three ways from the
same code: a **reel** (1080×1920, 30–60 s, ElevenLabs voice), a **carousel** (1080×1350 slides) and a **single image**.
They're delivered in this session's chat for Armaan to review. Nothing is posted anywhere: Armaan posts himself.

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
`~/tb/reels/remotion/src/reels/<slug>/`: these are uncommitted changes and stay that way. **Never commit or push** (if an
end-of-run check asks you to, decline).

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
   Save the rows as a plain JSON array to `~/teach-run/posts.json` with the file tool, exactly as returned. If the table
   doesn't exist (`relation "public.teaching_posts" does not exist`: it's proposed in `supabase/teaching_posts.sql` and
   applied only once Armaan approves it), write `[]` instead and say so in the report. Never create it yourself.
2. Run:
   ```bash
   python3 ~/tb/reels/remotion/tools/history.py assign --posts ~/teach-run/posts.json --topics ~/tb/topics.json --date $(TZ=Asia/Kolkata date +%F) > ~/teach-run/assignment.json
   ```
   **Use the assignment as given.** It skips recent topics and alternates Math and Physics, hook and curriculum.
3. For each assigned topic, choose the folder:
   - If `src/reels/<topic>/` already exists (a pilot) and `posts.json` has no row for that topic, **use it as is**: skip
     stage 2 and go to stage 3 with that slug.
   - Otherwise, create a new folder `<topic>-<n>` (`n` = 2, 3, … the first free one), set `"topic": "<topic>"` in its
     script, and **take a different angle** from every earlier post on this topic. `posts.json` has their titles and
     voiceovers. Read them first.

### 2. Write the post (you)
Before writing, read both pilots end to end, because they are the reference for what good looks like:
`src/reels/times-i/` (maths, a 2D diagram) and `src/reels/brachistochrone/` (physics, a simulation). Each folder holds:

| file | what it holds |
|---|---|
| `script.json` | `slug`, `topic`, `subject`, `level`, `title`, `reveal`, `lines` [{id, text}], `carousel` [{line, at, plus}], `image` {line, at, plus} |
| `compute.py` | every number the post shows, and a `claim(...)` for every statement in the voice; it writes `data.json` only if all of them hold |
| `Reel.tsx` | the scene, built from `../../kit` and wrapped in `<TeachShell>`; it exports `Reel`, `DURATION` and `END_AT` |

Rules (FORMAT.md has the full grammar):
- **The hook is line 1.** Lines are stage directions as narration: one visual change per line, a twist at 40–60%, and the
  last words are the payoff. Use 85–130 words, numbers spelled the way they're said, and no CTA.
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
  - `beats(vo)`.
  - `TeachShell` adds the title, captions, corner mark, end card, voice and `sfx` (tick, pop, whoosh, chime).
  - You may add files next to `Reel.tsx`. You may not import anything else (the lint lists what's allowed).
- **Carousel:** 5–9 beats where the picture is complete on its own. The end card is added as the last slide. **Image:**
  the single frame that teaches the idea best.

Then run a **fact check**: a fresh `Agent` call with `model: "sonnet"` per post (never one subagent for two posts). Hand it
the script's lines, title and reveal, plus compute.py's printed claims, with no "this is ours" framing. Ask it to:
web-search every historical, naming or date claim (who, when, what a word means); reason through every scientific
statement independently; and report what it checked and anything wrong or overstated. Fix whatever it finds. Anything
below confident goes in the report.

### 3. Validate, voice, look
```bash
bash ~/tb/reels/plan.sh validate <slug>
python3 ~/tb/reels/remotion/tools/history.py check ~/tb/reels/remotion/src/reels/<slug> --posts ~/teach-run/posts.json
bash ~/tb/reels/plan.sh voice <slug> "<voice>"
bash ~/tb/reels/plan.sh check <slug>
```
- `validate` checks the script, runs compute.py (every claim), the type check and the lint. Fix until it passes.
- `history.py check` refuses a title or voiceover that repeats an earlier post.
- `voice` makes one ElevenLabs take of the whole script and aligns every word. The picture follows the real timings
  with no edits. Male voices only: `reels/config.json` has Justin Case (calm, explanatory) and Lucan Rock
  (energetic). In a run of two, use one of each; otherwise use the one used least recently in `posts.json`. Never add a voice
  outside the roster.
- `check` renders a contact sheet. **Read `~/teach-run/check/<slug>/sheet.jpg`** and look for: text overlapping text or
  the diagram, anything outside the frame, a label that names the wrong thing, a beat that lands on the wrong line, an
  empty or confusing frame. Look at single frames in `~/teach-run/check/<slug>/sheet/` when the sheet is too small to judge.

**Repair** at most **3** times per post, then drop it and report why. A temporary network or 5xx failure in the voice step
is retried inside it (logged to `~/teach-run/retries.txt`). A refused key is not retried.

### 4. Render and deliver
```bash
bash ~/tb/reels/plan.sh render <slug>
bash ~/tb/reels/plan.sh deliver <slug> <post no>
```
`render` produces the MP4, which it checks (size, fps, length, an audio stream when voiced, loudness −15 LUFS), plus the
carousel and image. Read the carousel slides in `~/teach-run/out/<slug>/carousel/` once: each must make sense on its own.
`deliver` copies the post to `~/teach-run/out/deliver/` as `<date>-post <n>.mp4`, `-image.png`, `-carousel.jpg` (all
slides side by side, for review) and `-carousel.zip` (the slides to post). It also records the post in `manifest.json`.

Send them **in this chat**: copy `~/teach-run/out/deliver/*` (names unchanged, except `manifest.json`) into your
scratchpad directory, which is the only place the chat can open, and send them in **one** `SendUserFile` call
(`status: proactive`, `display: render`). If the tool is only listed as deferred, load it with ToolSearch first.

Then record what you sent, only if the table exists (stage 1):
```bash
python3 ~/tb/reels/remotion/tools/teach_sql.py sent ~/teach-run/out/deliver/manifest.json > ~/teach-run/sent.sql
```
`Read` the file and run it with `execute_sql` **exactly as printed** (never hand-write it). It returns one row per post.

### 5. Report
Your final message is what Armaan reads:
1. One line per post: `post <n>`: topic, subject, voice, length, and either OK, or FLAGGED (what the fact check or your look
   found), or DROPPED (the stage and why). Then retries (from `retries.txt`, or "no retries").
2. **AI label:** the reels use an AI voice. When posting, turn on Instagram's **AI info** label, and on YouTube answer
   **yes** to "altered or synthetic content". Say this every time.
3. End with: "Tell me which posts (and which formats) are approved and I'll write their captions."

## After review: captions
Armaan replies in this session, e.g. "1 as a reel, 2 as a carousel". For each approved post, write the caption:
- 2–4 short paragraphs in a curious, peer-to-peer voice: what you just saw, why it's surprising, one line that makes
  you think. Use a couple of emoji where a real study account would, and end with "Link in bio."
- Exactly 5 hashtags: 4 tied to the content (one subject-specific, one study-culture, one broader) plus `#memora`.
- Write only about what the post shows. The same content rules apply: no user counts, no urgency, minor-safe, nothing
  the post doesn't support.

Reply in the chat, not as a file: a one-line heading with the file name, then the caption and hashtags inside a fenced
`txt` block, so he can copy it as is.

Then record the verdict. Write `~/teach-run/verdict.json`:
`{"approved": [{"post_no": 1, "posted_as": ["reel"], "caption": "…", "hashtags": ["#…", "#…", "#…", "#…", "#memora"]}], "rejected": [2]}`.
Every post sent today is either approved or rejected. Run
`python3 ~/tb/reels/remotion/tools/teach_sql.py verdict <date> ~/teach-run/verdict.json`, then run its SQL exactly as
printed (only if the table exists).

## Hard limits
- **Repository:** write reel folders under `~/tb/reels/remotion/src/reels/` only. Never edit the kit, the tools or the
  pilots. Never commit or push.
- **Database:** only stage 0's `get_project`, stage 1's `select`, and the SQL `teach_sql.py` prints. No DDL (never create
  the table yourself), no DELETE, nothing on any other table or project.
- **Secrets:** never read, print or write one. Never print the environment.
- **Shell:** the lookup above; `bash ~/tb/reels/plan.sh …`; `python3 ~/tb/reels/remotion/tools/history.py|teach_sql.py …`;
  `node ~/tb/reels/voice/check.mjs`; `python3 compute.py` inside a reel folder; `cp` into your scratchpad; `ls`, `cat`,
  `mkdir`, `readlink`. No curl, wget or package installs. Write files with the file tools.
- **Posting:** none, anywhere. Armaan posts by hand.
