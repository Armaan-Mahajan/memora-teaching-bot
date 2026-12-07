# Research: how visual math & physics Shorts are made (December 2026)

This is the research behind the repository's design: what the channels we want to sound and look like actually do, what they're built with, what the platforms require, and what we tested in this container before choosing a stack. Numbers are measured from the videos' own metadata and auto-captions unless a source is linked.

## 1. The reference channel: RattleNSnicker

The two examples that started this project ([Aristotle's wheel](https://www.youtube.com/shorts/iDv4jo7yYZI), [Riemann hypothesis](https://www.youtube.com/shorts/KKYdfQA0rpw)) are from **@RattleNSnicker**. It is a new channel: first uploads in November 2026, 23.5k subscribers by 3 December, 21 Shorts. Its best performers:

| Short | Views | Length |
|---|---|---|
| Why Did It Take 60 Years to Find THIS Shape? (Einstein tile) | 2.45M | 45 s |
| Why Does Cutting THIS Shape in HALF Make It LONGER? (Möbius strip) | 619k | 45 s |
| Why Did THIS Math Problem Take 167 YEARS to Solve? (Riemann) | 382k | 52 s |
| Why Is This 120-Year-Old Dot Puzzle UNSOLVED? (no-three-in-line) | 203k | 50 s |
| How Can a SMALL Wheel Travel as FAR as a BIG One? (Aristotle's wheel) | 19k | 36 s |

**The format, measured frame by frame** (storyboard frames about one per second, plus word-timed captions):

- **1080×1920, 30 fps, 35–52 s.** 99–135 spoken words, **2.4–3.0 words/s**.
- **Persistent hook title** at the top, held for the whole video, in bold italic with one or two words in the diagram's colors ("How Can a **SMALL** Wheel Travel as **FAR** as a **BIG** One?"). In the last second it's replaced by the problem's name ("The No-Three-in-Line Problem").
- **One diagram, centred, on pure black with a faint grid.** It takes roughly the middle third of the frame, with wide empty margins. *(Superseded 2026-12-07: our frames read as empty next to stronger references; FORMAT.md "Fill the frame" now has the subject fill the stage.)* Neon strokes with a soft glow (bloom). Colors are semantic: the small wheel is blue everywhere (diagram, caption, title), the big one gold, and "wrong" is red.
- **Captions: one 2–4 word phrase at a time**, under the diagram, keywords colored to match the diagram element they name.
- **A visual change about every second**, each one keyed to a spoken phrase. The script is written as short imperatives that are also stage directions: "Roll them separately." "Now lock them together." "Mark the bottom of both wheels." "Move this dot." The narration tells you what to look at as it moves.
- **Structure:** claim or question (0–3 s) → simplest case → the twist ("But the smaller wheel hasn't changed size. So where did that extra distance come from?") → the reveal shown visually → the name of the thing as the last words. No outro, no CTA, no face.
- **2D and 3D.** The wheel and prime videos are flat neon line art. The pegboard and Möbius videos are lit 3D (tilted board, glowing spheres, a twisting strip) with bloom.
- **News pegs.** Two of five are hooked to very recent results: the no-three-in-line record from October 2026, and the Lean-verified Riemann hypothesis proof from 20–21 November 2026, which [the Lean community blog](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) confirms.
- **Background music under the voice** (the auto-captions show `[music]`). We use our own track, not theirs (section 6).

We can't see their tools. The look (SVG-style strokes with glow, and three.js-style lit 3D with bloom) and the volume (21 polished Shorts in about three weeks) are consistent with an automated, code-rendered pipeline plus AI voice. Treat that as an inference, not a fact.

## 2. Other creators doing this well

Shorts tabs of about 30 math and physics channels, ranked by views (pulled 3 December 2026). The animated, faceless ones are the relevant set:

| Channel | Subs | Median Short | Best Short | Built with | What to take |
|---|---|---|---|---|---|
| **MindYourDecisions** | 3.3M | 86k | *Surprising circular motion from lines*: **55M** | animated geometry | A pure visual surprise (straight lines making a circle) beats any explanation. "What does sine actually mean?" 1.2M. |
| **3Blue1Brown** | 8.8M | 770k | *The medical test paradox*: **11M**; *The inscribed square problem*: 4.4M | Manim; Shorts are cut-downs of long videos by an editor ([credit](https://www.3blue1brown.com/about)) | Opens with "Here's a question that nobody in the world knows the answer to." A 1000-dot grid makes a probability visible. ~2.9 words/s. |
| **Dr. Trefor Bazett** | 630k | 59k | *An infinite block overhang?*: **7.7M** | Manim-style (LaTeX sums, stacked blocks) | A live numeric readout ("overhang = 1.94") grows as blocks are added. A concrete big number ("10 brick lengths takes more than 20,000 blocks"). Physics and math at once. |
| **The Science Asylum** | 732k | 43k | *Can a Moon Orbit in a Square? Yes!*: 2.7M | presenter + animation inserts | Absurd question, then a visual yes (Fourier epicycles as "moon moons"). |
| **Mathematical Visual Proofs** | n/a | 16.5k | *Cut a Circle in Three*: 1.5M | Manim ([creator's posts](https://oauth.lightnews.app/bsky/tedgar7.bsky.social)) | Proofs without words, often music-only. A strong single-image and carousel source. |
| **Polymathematic** | 113k | 31k | *Save $1 a Day… 1.73%*: 957k | animated | Everyday framing ("chessboard squares", "pants before underwear: commutativity"). |
| **minutephysics** | 6.0M | 210k | *When 2 + 2 = 3.999999999…*: 994k | hand-drawn | Overturning a rule students "know" (velocity addition). ~3.9 words/s, the fastest here. |

Live-action channels (Veritasium, Steve Mould, The Action Lab, Physics Girl) dominate physics Shorts by views, but they film real objects. Nothing to copy from their production; their *topics* (Leidenfrost, backspin, polarisers) are fair game for simulation.

**What the hits share:** one concrete, slightly absurd question; one picture you could screenshot; a twist at 40–60%; a number or name as the payoff. All are 32–58 s. None ask for a follow or say "link in bio" mid-video.

## 3. Tools: what these videos are built with

| Engine | Used by | Strengths | Weaknesses |
|---|---|---|---|
| **Manim** (Python, MIT) | 3Blue1Brown, Mathematical Visual Proofs, most math YouTube | Best LaTeX (symbol-level morphing), math primitives, a huge corpus of examples (so LLMs write it well) | No bloom or glow in 3D (Cairo); 3D is slow; needs a LaTeX install; not built for captions, audio or brand layout |
| **Motion Canvas** (TS) | diagram explainers | Live editor, voiceover-synced timelines | Small ecosystem |
| **Remotion** (React) | product and data videos; the outreach bot | HTML/SVG/CSS + three.js in one deterministic renderer, KaTeX, stills from the same code; our captions, voice and brand code already exist | Equation morphing is manual; [license](https://www.remotion.dev/docs/license/faq) is free for individuals and teams of up to 3 people |
| **HyperFrames** (HeyGen, Apache-2.0) | agent-made videos | HTML→MP4, deterministic, made for coding agents ([repo](https://github.com/heygen-com/hyperframes)) | Young; nothing we need that Remotion lacks |
| **Blender** (+ Python sim) | physics-sim Shorts (e.g. [double pendulum](https://github.com/jam643/doublependulumblender)) | Photoreal 3D | Heavy; about an hour per 1080p clip in that example |

Two open-source "AI → math video" pipelines are worth noting for their checks rather than their output: [Math-To-Manim](https://github.com/HarleyCoops/Math-To-Manim) runs a numeric `verify_math` step, an AST scene check, and a 12-frame contact sheet. [explainer-video](https://github.com/manoletre/explainer-video) times every animation to word timestamps.

### Tested in this container (4 vCPU, no GPU)

The same 6 s "× i is a quarter turn" scene, built in both engines at 1080×1920:

| | Manim CE 0.22.1 | Remotion 4.0.529 |
|---|---|---|
| Render time, 6 s of 2D | **3.9 s** | 19.5 s (≈ 10 s of that is bundling, paid once per run) |
| Neon glow in 2D | stacked translucent strokes, looks right | SVG blur filter, looks right |
| LaTeX | needs TeX Live (≈ 60 s apt install, 335 MB); `TransformMatchingTex` morphs symbols, which is excellent | KaTeX, no install; no symbol morph |
| 3D with bloom | no bloom | **three.js + postprocessing Bloom works**: 5 s of a lit 8×8 glowing pegboard in 91 s on CPU (SwiftShader) |
| Captions, VO, brand, end card | to build | already exist in the outreach bot |
| Full pilot (46 s, 2D) | — | **49 s** |

The test also caught a real failure mode. A TeX string typed as a plain JS string lost its backslashes (`\;` became `;`) and rendered wrong without any error. The kit now takes TeX only through `String.raw`, and frames are always looked at before delivery.

**Decision: Remotion as the single renderer**, extended with a math kit (planes, arrows, arcs, glow, KaTeX, beat timing) and, for the occasional 3D topic, `@remotion/three`. It is one engine for reels, carousels and single images, and it reuses the outreach bot's voice, caption and brand code. Manim stays an option: if symbol-level equation morphing turns out to matter, Manim can render transparent clips that Remotion composites.

## 4. Voiceover: ElevenLabs

- Use `POST /v1/text-to-speech/{voice_id}/with-timestamps` ([docs](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)). It returns audio plus per-character start and end times; words and captions are derived from those. The outreach bot already does exactly this (`reels/voice/tts.mjs`, curl through the proxy so the network secret attaches).
- **Change from the outreach bot:** generate the whole script as **one take**, not one request per line, so the delivery flows the way these channels' narration does. Then cut it into lines by the alignment. Visual beats key to words (`B.word('lands', 'minus')`), so the picture follows the real voice.
- Pace: the reference channels run 2.4–3.0 words/s; the outreach bot's roster voices measured 2.4–2.6 on `eleven_v4`. Budget 2.4 for planning.
- This session has no ElevenLabs key (`api.elevenlabs.io` returns `workspace_not_found` without the network secret), so the pilot is silent with estimated timings.

## 5. Platform rules that affect us

- **Meta AI labels.** Meta requires an AI label on content with "photorealistic video or realistic-sounding audio that was digitally generated", and its own example is a reel with a realistic AI voiceover ([help page](https://help.instagram.com/761121959519495), [Hootsuite summary](https://blog.hootsuite.com/ai-disclosure-policy-for-instagram/)). **Every reel with an ElevenLabs voice should be posted with the AI label on.** Diagrams alone don't need it. Separately, since 31 August 2026 accounts that present an AI-generated *person* must carry a profile label ([TechCrunch](https://techcrunch.com/2026/08/31/instagram-puts-new-limits-on-undisclosed-ai-profiles/)). We have no persona, so it doesn't apply.
- **YouTube "inauthentic content"** (clarified, effective 16 July 2026): "mass-produced or repetitive" content made "with a template with little to no variation" loses monetization ([TechCrunch](https://techcrunch.com/2026/07/20/youtube-clarifies-policies-around-ai-slop-and-upsetting-videos/), [Tubefilter](https://www.tubefilter.com/2026/07/13/youtube-inauthentic-content-monetization-policy-update/)). Monetization isn't our goal, but the same quality bar protects reach. So every reel gets a genuinely different diagram and script; the shared chrome (title, captions, mark) is fine, a shared *scene* is not.
- **Sound-off viewing** is common (one [cited figure](https://dev.to/bulkdl/hook-engineering-the-science-of-the-first-3-seconds-in-short-form-video-2026-2jp9): 54% of Reels views start muted; unverified). Burned-in captions are required, never optional.
- **Carousels:** practitioner guides converge on 7–10 slides, one idea per slide, a cover that works alone, and saves as the metric that matters ([Sprout](https://sproutsocial.com/insights/instagram-carousel/), [Metricool](https://metricool.com/instagram-carousels/)). These are marketing blogs; treat them as heuristics.

## 6. Music

We are not using the reference channel's bed. Since 2026-12-04 every teaching and outreach reel uses one track of our own:
**"Second Derivative"** (`reels/remotion/public/music/second-derivative.mp3`; the same file in memora-outreach-bot). It was generated with
ElevenLabs Music: 2:37, 74 BPM, E minor, beatless late-night neo-soul with Rhodes, vibraphone and guitar. It's one steady
groove (loudness range 4.7 LU), so any 40–60 s of it works under a reel.

`kit/Music.tsx` places it: the track's last chord (an Em at 142.77 s into the file) lands on the end card, so every reel ends on
the same chord, which works as a sonic logo. It plays about 20 dB under the voice while it speaks and about 13 dB under it in the gaps.
Outreach runs about 2 dB louder. `TeachShell music={false}` leaves it out.

Licensing: ElevenLabs says its music is [cleared for commercial use](https://elevenlabs.io/eleven-music-model-specific-terms)
on paid self-serve plans ("all online and offline commercial use permitted, except film, TV, radio, & Studio Games"); social
media is online use. The free tier isn't cleared; this track was made on Starter (paid, no attribution required; its rights
stay with the track if the plan changes). Starter is listed "For Individual Use Only", so move to a business plan if Memora
posts as a company. The [music terms](https://elevenlabs.io/music-terms) (§2.1) bar prompts that name real artists, songs,
albums or labels. The prompt describes the sound instead (tempo, key, chords, instruments, mix), so a replacement track must
be generated the same way. A first version, "Derivative", was dropped because its prompt named reference songs.

## 7. Accuracy

The outreach bot banned diagrams because "a wrong diagram is confidently wrong and slips past review." Here the diagram *is* the product, so the safety comes from the following instead:

- **Computed, never drawn.** Each reel has a `compute.py` that produces every coordinate, label and angle the scene uses, and asserts the claims the voiceover makes. If an assertion fails, `data.json` isn't written and the reel can't render. Physics reels integrate the real equations of motion (fixed-step, deterministic) and check conserved quantities.
- **Labels printed from values.** "−1 + 3i" on screen is formatted from the number, never typed.
- **Fact-check subagent** (same pattern as the outreach bot) for history and names: dates, who proved what. RattleNSnicker's Riemann short shows why: a fact that's two weeks old has to be sourced, not recalled.
- **Look at the frames.** A contact sheet of stills is inspected before delivery. That's how the TeX bug above was caught.
