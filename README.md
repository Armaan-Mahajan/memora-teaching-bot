# memora-teaching-bot

The sister of [memora-outreach-bot](https://github.com/Armaan-Mahajan/memora-outreach-bot). Same job: reels, carousels and single images that grow Memora's Instagram. Different approach: instead of showing the app, each post **teaches one genuinely cool, visual idea in math or physics**, with Memora's mark in the corner and an end card at the close.

Think "why does i × i = −1?" answered by watching a point turn a quarter circle twice, or "why does 45° throw farthest?" answered by a real simulation sweeping the angle.

Nothing here posts anything. Like the outreach bot, every output stops at a human for review.

## status

Early. What exists today:

- **`RESEARCH.md`**: how the channels we want to sit beside (RattleNSnicker, 3Blue1Brown, MindYourDecisions, Dr. Trefor Bazett, Mathematical Visual Proofs, The Science Asylum…) build their Shorts, what tools they use, platform rules (Meta's AI label for AI voiceover), and engine tests run in this repo's environment.
- **`FORMAT.md`**: the reel grammar: frame layout, color meanings, script rules, timing, and the accuracy contract.
- **`topics.json`**: a starter allowlist of 44 topics (26 math, 18 physics; hook and curriculum tiers; ages 13–18).
- **`reels/remotion/`**: the renderer, a math kit, and one pilot reel, `times-i`, which renders end to end (silent, with estimated voice timings).

Next: ElevenLabs voiceover as one take with word alignment, a physics-simulation kit and pilot (projectile or brachistochrone), carousel and still export, the planner runbook for scheduled runs, and music (see RESEARCH.md §6).

## how a reel is made

```
script.json ──► tools/estimate_vo.py ──► vo.json ─┐        (later: ElevenLabs one-take + alignment → vo.json)
compute.py  ──► asserts every claim  ──► data.json ┼──► Reel.tsx (kit) ──► Remotion ──► MP4 / stills
                 (fails = nothing renders)          ┘
```

1. **Script** (`src/reels/<slug>/script.json`): hook title, the answer that replaces it at the end, and the voiceover lines with ids. `*accent*` / `_brand_` / `~wrong~` mark keywords for the title and captions.
2. **Compute** (`compute.py`): every coordinate, angle, label and simulated path the picture uses, plus assertions for every claim the script makes. It writes `data.json` only if all of them hold.
3. **Voice timing** (`vo.json`): estimated now, aligned from ElevenLabs later. Same shape either way.
4. **Scene** (`Reel.tsx`): draws the diagram only, with the kit's `plane`, `Grid`, `Arrow`, `Dot`, `Arc`, `Label` and `Tex`. Beats come from the voice: `B.word('lands', 'minus')`. `TeachShell` adds the title, captions, corner mark, end card and audio.

## run it

```bash
cd reels/remotion
npm ci
python3 src/reels/times-i/compute.py
python3 tools/estimate_vo.py src/reels/times-i/script.json
npx remotion render src/index.ts times-i out/times-i.mp4
```

Stills for a contact sheet or a carousel: `npx remotion still src/index.ts times-i out/f300.png --frame=300`.

## why Remotion (and not Manim)

Manim is what most math channels use, and it renders 2D faster and morphs LaTeX beautifully. Remotion won on everything else this bot needs: 3D with real bloom via three.js, KaTeX with no TeX install, captions, voice and brand code already built in the outreach bot, and one renderer for reels, carousels and images. The numbers are in RESEARCH.md §3. Remotion's license is free for individuals and teams of up to 3.
