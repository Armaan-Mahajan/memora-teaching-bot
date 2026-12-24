# FORMAT: what a Memora teaching reel is

The brief for anyone, human or planner, writing a reel. The reasoning and sources are in RESEARCH.md.

## The frame (1080×1920, 30 fps)

```
   y=0    ┌──────────────────────────┐
          │   (Instagram top UI)     │
   y=250  │ PART 1 OF 3 · THE NAME   │  ← kicker: small caps (series part, then the name of the thing)
          │ The claim, in serif      │  ← title: the hook claim, Newsreader, 1–2 keywords coloured and glowing;
          │ an italic subtitle       │     swaps to the answer/name at the end; subtitle: one italic line
   y=520  │                          │
          │      ╭──────────╮        │
          │    ONE subject, big:     │  ← the stage (no box): the subject fills it edge to edge, filled shapes on
          │    fills the band        │     black, numbers from compute.py
          │      ╰──────────╯        │
   y=1330 │                          │
   y=1400 │    caption phrase        │  ← ≤ 4 words, keywords in the diagram's colors
   y=1525 │ ◎ Memora                 │  ← corner mark, the whole teaching part
   y=1590 │   (Instagram bottom UI)  │
          └──────────────────────────┘
          last 2.8 s: end card (logo, "Learn it. Then actually remember it.", the-memora.com)
```

## The look

A lit page, not a dark screen (Armaan, 2026-12-10, after studying the channels that out-perform us):
- **The navy ground** (`public/ground.jpg`, made by `tools/make_ground.py`): deep blue with light falling from above the
  title, a slow cloudy texture, grain and a vignette. `TeachShell` lays it under every reel; scenes never paint their own
  background.
- **The title block** comes from script.json (`<TeachShell script={S}>`): a **kicker** in small caps (the series part,
  then the name of the thing: "The Koch snowflake"), the **title** in Newsreader (a book serif) with its keyword coloured
  and softly glowing, and an optional italic **subtitle** (≤ 48 characters) that finishes the claim. The title block is
  the same on the reel, the cover and the thumbnail.
- **Glow belongs to the payoff.** `<Halo x y r color>` puts a soft light behind the answer (amber by default); nothing
  else glows that way.
- Captions stay in Geist (they're read at speed); the readouts in the stage corners use the kicker's small caps for their
  names.

## Colors mean things

- **Blue** (`C.blueL`): the object being followed.
- **Amber** (`C.amber`): what changed, the answer, the payoff.
- **Violet** (`C.violetL`): a second object, or Memora's own words (the title's answer line).
- **Red**: wrong, or a contradiction.
- **Green**: correct.

The caption and title use the same color as the thing they name, so the eye links word to shape.

## Fill the frame

An empty frame is the main thing that makes a reel look cheap. On every line:
- **The subject fills the stage** (x 60–1020, y 520–1330): it spans most of the band's width or height, not a dot or a
  thin line in the middle of black. Size the plane so the shapes that matter reach the edges of the band.
- **Filled shapes carry the colour, not hairlines.** Draw the thing itself as an area: a number as a thick arrow, a turn
  as a swept wedge, a ramp as a block: in 3D, `<Arrow3D>` / `<Solid>` (see "3D"), with `bloom` on big 2D shapes. Strokes are thick (the kit's
  defaults: arcs 12 px, arrows 14 px, dots r 22).
- **No box, no always-on grid.** Axes and grid appear only in the lines that use them, faint (`<Grid>` defaults to 40%).
- **Every line changes the picture**, and the subject stays big while it does.
- `plan.sh check` runs `fill_check.py` on the contact sheet: a frame fails when drawn shapes cover less than 4% of the
  stage, or span less than 50% of both its width and height. Pass it by making the subject bigger or filling it.
  **Never** pass it with decoration (background shapes, extra labels, patterns): one subject, big.

## 3D

Every reel draws its subject as lit 3D objects (kit/three.tsx, on three.js). A reel never imports three.js itself.
- **`<Stage3D P={P} ...>`** covers y 340–1330 (the stage band and the space beside the title block) with the house lights, material and glow. Put it inside
  `<TeachShell>` like an SVG layer; 2D layers (labels, maths, readouts) go **after** it so they sit on top.
- **Primitives** (plane units; sizes in px): `Solid` (a 2D outline extruded into a slab: wedges, ramps, areas),
  `Arrow3D` (a number or a vector as a thick arrow), `Tube` (tracks, number lines, curves, a path in 3D), `Ball` (a
  point or a moving body), `Surface` (a mesh through a grid of 3D points from data.json; seams shade smoothly).
  Every vertex still comes from data.json; 3D paths and grids are written by compute.py like any other number.
- **Flat topics** (topics.json `visual` is not `"3d"`): `cam="flat"` (the default). The camera faces the plane, so a 3D
  point `(x, y, 0)` lands on exactly the pixel `P.p(x, y)` and 2D labels stay aligned; it drifts very slightly.
  **Exactly one 3D moment** per reel: `export const MOMENT = { at, dur }` (from beats, 2–3 s) and
  `<Stage3D moment={MOMENT} end={END_AT}>`. The camera swings to an oblique view and back. Put it where nothing is read
  off the picture: on the payoff line once the answer is shown, never while a number, angle or label is being said. Start
  it about 1.4 s into that line, so a clean frame is left under the answer for the carousel's last slide.
  2D labels fade while it runs: `const flat = 1 - useMoment(MOMENT, END_AT)` and multiply their opacity by `flat`.
  Stills (carousel, image, thumbnails) are refused inside the moment, like the title change and the end fade.
- **3D topics** (`visual: "3d"`): an orbit camera, `cam={(t) => orbitCam({ az, el, fov, framing })}`, moving slowly and
  driven by beats (closer when the subject forms, a dip or turn when the voice points at a side you can't see). No
  `MOMENT`. Pin a 2D label to a 3D point with `project(camAt(P, camFn, s), point)`.
- **Never:** 3D as decoration (spinning logos, floating shapes that aren't the subject), a skewed view while a value is
  read off the picture, `useFrame`, clocks or random numbers.
- Examples: `koch-snowflake` (flat + one moment, and the reference for the hook, the look and a long script), `times-i` and
  `brachistochrone` (flat + one moment, made before the hook rules), `mobius-one-side` (a 3D topic).
- The lint enforces `<Stage3D>`, the one moment for flat topics (with `end={END_AT}`) and the banned imports. `<Stage3D>`
  refuses to render a moment that lasts less than 2 s or more than 3 s inside the reel and says by how much. Rendering uses Chromium's
  software GL (`--gl=swangle`): a reel takes about 2.5× as long as a 2D one (~8 min for 50 s).

## The hook

The first second decides whether anyone stays. Three rules, all checked:
- **Open on the finished picture.** The reel starts on its payoff picture: the full, most striking state of the subject,
  filling the frame. Line 1 is said over it; then the reel rewinds and builds it. In code:
  `export const COLD_OPEN = coldOpen(vo, <a time on the payoff line>)` and `<TeachShell coldOpen={COLD_OPEN}>`; the
  shell freezes the scene at that time under line 1, then scrubs back to the story over 0.8 s (stills avoid the rewind).
  The shell freezes only its children, so the drawing lives in a `Scene` component that reads the frame, and `Reel` is
  just `<TeachShell …><Scene /></TeachShell>`; the lint refuses frame hooks in the component that renders the shell.
  The contact sheet's first frame (`00-open`, frame 0) is the cold open, and the fill check holds it to the same bar.
- **A claim that sounds wrong, never a question.** The title and line 1 state something that sounds false or impossible
  and turns out true: "This *edge* never ends" / "This snowflake has an edge that never ends. A small tin of paint still
  fills it." A plain textbook question ("Which angle throws farthest?") is refused. The puzzle shape asks its question
  on line 2 or 3, after the claim.
- **Call back.** The payoff line returns to the hook's claim, now explained, and shares its key word ("An edge that never
  ends, around an area a tin of paint can fill."). `check_script.py` fails a payoff line with no word in common with line 1
  or the title.

## Length

Every post is `"length": "short"` or `"long"`, from the assignment. Short is the default: `history.py assign` makes one
long post every other day (on even-numbered dates by ordinal), giving it to a series part or a famous topic first, and a
due series part is always long. Short means short: on YouTube the early 34–45 s reels were watched much further through
than the longer ones, and views fell the week everything ran 45–86 s (Armaan, 2026-12-19):

| length | spoken words | the whole reel | what it holds |
|---|---|---|---|
| `short` | 55–80 | 25–40 s | the hook, the build, the twist, the payoff: no detours |
| `long` | 150–260 | 60–125 s | a story: the hook, the build, **one worked example**, the twist, **one exact piece of history** when the topic has one, **one real-world line**, the callback |

A long script names its story beats in `"story"`: `{"example": "<line id>", "real_world": "<line id>", "history":
"<line id>"}` (history only when there's a real one). The history line and the real-world line state facts compute.py
can't check, so each has a `"sources"` entry, `{"line", "url", "claim"}`, and the fact check verifies them against the
source. The **real-world line** is the one exception to "never a line about the topic in general": it names one concrete
place the idea turns up (a coastline measured with a shorter ruler, a phone's radio, the power grid), with a fact, never
"it's useful" or "it's everywhere". It still narrates the screen: draw the thing it names.

## Series

A few topics are told over several posts (topics.json `"series"`: `{id, name, part, of}`; two series of three so far).
`history.py assign` gives part n+1 once part n is approved, one part per run, and starts no new series while one is under
way. A series post carries the same `"series"` in script.json; the kicker shows "Part 1 of 3". Every part except the
last ends with one extra line, id **`"next"`**, naming the next part and asking for the follow: "Part two is a horn you
can fill with paint but never paint. Follow so you catch it." That line is the only place a script may ask for anything;
the payoff and its callback come just before it.

## The script

- **The length's word range** (see "Length"), budgeted at 2.4 words/s.
- **Line 1 is the hook**: a claim that sounds wrong (see "The hook"). Never a question, never "In this video…".
- **Write stage directions as narration.** Short imperatives the picture obeys: "Multiply by minus one." "Now lock them together." "Mark the bottom." Each line is one visual change.
- **Twist at 40–60%** (puzzle, build-up, wrong-guess shapes). "But…" / "So where did…" / "What's half of a half turn?"
- **End on the payoff, calling back to the hook** (see "The hook"). No CTA in the voice, except a series part's `"next"`
  line; Memora is in the corner and the end card.
- **Spell numbers the way they're said** ("minus three", "three i"), and mark keywords: `*accent*`, `_brand_`, `~wrong~`.
- **Narrate the screen.** Every line names something the viewer can see at that moment: the thing that just moved, the
  number that just appeared, the ball that's ahead. Never a line about the topic in general, how useful it is, or how the
  viewer will feel (a long script's one real-world line is the exception: see "Length"). The contact sheet (one frame 60% through each line) is where this gets checked: each frame shows what
  its line says.

### How it should sound

Said, not written: someone who knows this cold, explaining it to a friend at a desk. Mostly short sentences, some very
short ("A quarter turn."), the odd longer one; contractions; plain words; concrete nouns. Aim for a median of about five
words a sentence, with half the sentences five words or fewer and the longest under twenty. Read every line out loud
before running validate.
`tools/voice_lint.py` (run by `validate` on the lines, title and reveal) refuses the habits that make a script read as
LLM-made:
- contrast framing: "not just X", "it's not X, it's Y";
- set-ups and reveals: "here's the thing", "now the strange part", "the result? …", "honestly?", "but wait";
- stock openers and presenter filler: "ever wondered", "did you know", "let's dive in", "let's break it down";
- buzzwords and ad copy: unlock, game-changer, level up, seamless, "whether you're…", "no more…";
- benefit claims instead of the screen: "makes it easier", "helps you understand", "in seconds";
- slogan triplets ("Fast, simple, free.") and slogan fragments ("One idea. Two answers.");
- dashes and colons in spoken lines (say it as two sentences), more than one "!";
- even rhythm: six or more sentences all about the same length, or none of 4 words or fewer.
When it flags a line, rewrite the line the way you'd say it; don't swap in a synonym for the flagged word.

### Attitude

Deadpan and knowledgeable: the person who has known this for years and says the surprising part as if it were routine.
Calm and certain, never gushing; the surprise comes from the maths, not the voice. Dry rather than sarcastic, and quietly
unimpressed by how the topic usually gets taught (the formula with no reason, "it's obvious", the bit the textbook skips)
or by the picture being stubborn. What that sounds like:
- **Ask, then answer flat.** A real question, then the answer in one to three words, no build-up: "Which ramp wins? The
  curved one." / "How many sides does it have? One."
- **Understate.** Say the strange thing in the plainest words available and stop. No "incredibly", no "mind-blowing".
- **Show the numbers.** Work one small example out loud, step by step, before the general rule: "Two times i is two i.
  Times i again. Minus two."
- **One exact fact.** Where the topic has a real, checked history, one year or one name, said like a date on a receipt
  (never "legend has it"). Skip it when there isn't one.
- **Let the maths act.** A dry line can treat the maths as if it were behaving on purpose: "The i's cancel and nobody
  mentions them again."
- **Pause before the flat answer**, not after the joke: `[short pause]` on the answer line is usually enough.

A few lines it fits:
- "Obviously the big wheel. Except no."
- "They all arrive together. Rude."
- "Your textbook gives you the formula and leaves."
- "Same answer, every time. Physics doesn't care what you guessed."
- "The straight ramp is shorter. It loses anyway."
- "Eight balls, one finish line. Physics being difficult on purpose."
Limits:
- **Two or three dry lines a script**, around the hook and the twist. The payoff line stays straight: the name or the rule,
  said plainly. Every dry line still narrates the screen.
- **Cynical about how it's taught, never about the subject**: no "maths is useless", no "you'll never need this". The
  point is that it's better than the textbook let on.
- **Never at the viewer**, a person, a teacher, a school, an exam board or a curriculum by name. Never mean, no swearing.
- **Jokes don't make claims.** The accuracy contract covers every line, dry ones included: no invented history, numbers
  or "nobody knows this".

**Tone.** One tone for the entire reel. The voiceover is one take, and `script.json` names its tone once, as `"tone"`:
`matter-of-fact` (the default), `deadpan`, `dry` or `flat`. The voice is told it once, at the start of the take, and keeps
it for every line; the dry lines are dry in their words, not in a change of delivery. So no line carries its own delivery
tag (`[deadpan]`, `[sarcastic]`, `[sighs]` … in a line are refused by `validate`); the only tags allowed inside a line are
`[pause]` and `[short pause]`, for the beat before a flat answer. Say the tone in the report; if Armaan hears it
overacted, change `"tone"` and record a new take. Tags are never shown or counted: captions, timing, word counts and the
history drop them.

## Shapes

Every post has a `"shape"` in `script.json`: the arc it takes, after the cold open and its claim. `history.py assign` rotates them by date and gives each post
a shape and a fallback (`shape_alt`, only if the topic truly can't take the first); no two posts share one on a day, so the
feed doesn't settle into one arc. All shapes keep the claim hook on line 1, the cold open, the accuracy contract, and the
callback ending.

| shape | the arc | checked |
|---|---|---|
| `puzzle` | The claim, then a concrete set-up and a question ("Three ramps. Which ball wins?"); a beat to guess; the picture answers. (brachistochrone) | line 2 or 3 ends with "?" |
| `build-up` | Start from something everyone accepts; add one step per line until the strange result falls out. (times-i) | — |
| `wrong-guess` | Say the answer most people give, out loud; the picture shows it failing (`~wrong~`); then the real one. | `~wrong~` in the first half |
| `picture-first` | After the hook, the whole result plays out with almost no words; then walk back through why it works. | lines 2–3 ≤ 12 words |
| `backwards` | Line 1 states the surprising result as plain fact; the rest works back to why it has to be true. | line 1 isn't a question |


## Timing

Scene code never uses hand-picked seconds for story beats. It asks the voiceover: `B.line('flip')` or `B.word('lands', 'minus')`. Until the ElevenLabs take exists these come from `tools/estimate_vo.py`; afterwards from the alignment, and the picture follows with no edits.

## Accuracy contract

1. `compute.py` produces every coordinate, angle, label and simulated path the scene shows, and asserts each claim in the script. If any claim fails, it exits non-zero and writes nothing.
2. Labels are printed from values (`fmt(z)`), never typed in the scene.
3. TeX only through `String.raw` and `<Tex>` (KaTeX in strict mode, so a bad string throws instead of rendering wrong).
4. Dates, names and "N years" claims are checked by a fresh fact-check subagent against sources.
5. Before delivery, a contact sheet of stills is looked at.

## Physics: honest simulation

- The motion is simulated in `compute.py`: forces in, positions out (RK4, small step). The scene only plays back samples
  (`sampleAt`) and never animates its own physics or eases a falling object.
- Every simulated number the voice states is checked a second way: against a closed form (π√(r/g)), or an independent
  method (quadrature) where none exists. Conservation laws are asserted along the way.
- Slow motion is a single constant factor per sequence, labelled on screen (`<SpeedTag slow={8}/>`, "⅛ speed"). The
  factor is chosen from the voice so that events land on their words. If no honest factor fits, the render stops and
  the lines get rewritten.
- Real units and a real scale (the brachistochrone is a 1.57 m tabletop ramp). Stopwatches show simulated seconds.

## Platforms

One render, two homes for a reel, plus Instagram for the stills. The limits the routine writes to
(tools/yt_meta.py checks YouTube; teach_sql.py checks the Instagram hashtags and alt text):

| | Instagram | YouTube Shorts |
|---|---|---|
| Video | 1080×1920 reel | the same MP4 |
| Cover / thumbnail | `thumbnail.jpg` (1080×1920). The **profile grid crops it to 3:4** (1080×1440, centred: y 240–1680), so the thumbnail puts the hook title inside that crop and `thumb_check.py` fails anything cut off | the same image |
| Title | cover title = the hook title as shown, markup stripped | ≤ **100 characters including hashtags**; ends with **#shorts plus 1–2** content hashtags (subject + topic), never hashtags mid-text |
| Text | caption: a short opening sentence (a reel shows ~44 characters, the feed ~125), the topic's name in the words, 2–4 short paragraphs, a couple of emoji, "Link in bio."; never asks for comments (they're off) | description: 2 short paragraphs, then `Learn it, then actually remember it: the-memora.com` ("link in bio" means nothing there) |
| Hashtags | exactly **5**, `#memora` last | exactly **3** on the description's last line, `#memora` last, **none repeating the title's** (YouTube shows title hashtags above the title instead) |
| Alt text | carousels and images: one text per slide (≤ 1,000 characters), what it shows and the words on it; reels can't have any | — |
| Tags | — | one comma-separated line, specific first, `memora` last; **≤ 500 as YouTube counts** (each tag's characters, +2 for the quotes around a tag with a space, + the commas); we stop at 480 |
| AI label | "AI info" on (AI voice) | "altered or synthetic content" = yes |

Thumbnails: `thumbnail` shows the title block over the complete, labelled diagram; a frame inside the hook line is
the cold open's payoff picture, which usually makes the best cover. `thumbnail_alt` (optional) is a frame
before the answer appears, for a no-spoiler cover. No still (carousel slide, image, thumbnail) may land on the title's
change to the answer or the fade into the end card. The kit exports those windows (`shellWindows`), and `stills.mjs`
refuses such frames.

## Formats from the same code

- **Reel:** the composition.
- **Carousel (7–10 slides):** stills of the same scene at its beats, one idea per slide, then the end card.
  - **Slide 1 is the cover**, in the feed and on the grid: the hook line over the finished picture (the reel's own opening frame), when that line is ≤ 72 characters; otherwise the first beat with a complete picture. Never an empty or half-drawn stage.
  - **Slide 2** is shown on its own to people who scrolled past the cover. It still carries the hook title, so it only has to make sense without slide 1.
  - **The slide before the end card is the one people save:** the payoff line, once the title has changed to the answer, with the finished, labelled picture. `check_script.py` wants that line last, and `stills.mjs` checks the answer is up and names a clean frame when it isn't.

  A slide's caption is its **whole line**, so a line used for a slide (or the image) is at most **72 characters** (two caption lines); longer, and it grows up into the diagram. `check_script.py` and `caption_check.py` enforce this.
- **Single image:** one still, typically a proof without words or the final frame.
- **Thumbnail:** the cover and Shorts thumbnail (see Platforms).
