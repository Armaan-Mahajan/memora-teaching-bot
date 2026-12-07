# Fill the Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teaching reels whose subject fills the band between title and caption, with an automatic check that fails empty frames.

**Architecture:** A pixel check (`fill_check.py`) on the contact-sheet frames `stills.mjs` already renders, run by
`plan.sh check`; a taller stage band and heavier kit defaults; FORMAT.md rules; times-i reworked as the worked example.

**Tech Stack:** Remotion 4 / React / SVG (kit), Python 3 + Pillow (checks), pytest, bash (`reels/plan.sh`).

**Spec:** `docs/superpowers/specs/2026-12-07-fill-the-frame-design.md`

## Global Constraints

- Stage band: **y 340–1330**, x 60–1020 (`BAND.stage`, `SAFE`). Title band (250), caption (1400) and mark (1525) unchanged.
- The Memora mark does not move.
- Accuracy contract unchanged: positions from data.json, beats from the voice, `lint_reel.py` rules still pass.
- One subject, big: no decoration added to pass the check.
- All repo paths below are relative to `/home/user/memora-teaching-bot`; work on `main`; commit trailer as usual.

## Review Focus

- A frame whose only "fill" is faint grid lines and grey tick labels must still fail (grid #16161d and faint #52525b
  are below the luma cut). → Task 1 test `test_grid_and_ticks_only_fails`.
- The end-card frame (`zz-end`) is skipped, not judged. → Task 1 test `test_end_card_skipped`.
- A caption phrase or a two-line title must not count as fill (they sit outside 340–1330). → Task 1 test
  `test_text_outside_band_ignored`.
- An empty sheet directory is an error, not a pass. → Task 1 test `test_no_frames_is_error`.
- A planner-written reel using `<Grid>` with no props must not get the old always-on box. → Task 2 default change.

---

### Task 1: `fill_check.py`, wired into `plan.sh check`

**Files:**
- Create: `reels/remotion/tools/fill_check.py`
- Create: `reels/remotion/tools/test_fill_check.py`
- Modify: `reels/plan.sh` (the `check)` case, after `caption_check.py`)

**Interfaces:**
- Produces: `measure(path: str) -> dict` with keys `area` (lit share of the band, 0–1), `span_w`, `span_h` (lit
  bounding box as share of band width / height, 0–1); `judge(m: dict) -> str | None` (None = pass, else reason);
  CLI `fill_check.py <sheet_dir>` → exit 1 listing each failing frame (`NN-<line id>`) with its numbers.
- Constants at the top: `BAND = (60, 340, 1020, 1330)`, `LUMA = 100`, `MIN_AREA`, `MIN_SPAN`.

- [ ] **Step 1: Write the failing tests** (synthetic 1080×1920 black PIL images written to `tmp_path`):
  - `test_dot_only_fails`: one r=20 blue dot at (900, 865) → `judge` not None.
  - `test_grid_and_ticks_only_fails`: grid lines `#16161d` every 100 px plus seven `#52525b` 30 px text labels across
    the band → not None.
  - `test_big_filled_subject_passes`: a filled amber half-disc radius 420 centred (540, 835) → None.
  - `test_thin_wide_arc_fails`: a 5 px semicircle stroke radius 300 → not None (span alone isn't enough).
  - `test_text_outside_band_ignored`: white text blocks at y 180–320 and 1370–1430 only → `area == 0`.
  - `test_end_card_skipped` / `test_no_frames_is_error`: CLI on a dir with only `09-zz-end.jpg` exits non-zero with
    "no frames"; a dir with a passing `00-a.jpg` plus a black `01-zz-end.jpg` exits 0.
- [ ] **Step 2:** `cd reels/remotion/tools && python3 -m pytest test_fill_check.py -q` → FAIL (module missing).
- [ ] **Step 3: Implement.** Grayscale, downscale ×0.5, threshold at `LUMA`, count within `BAND`. Fail when
  `area < MIN_AREA` or `max(span_w, span_h) < MIN_SPAN`. Start at `MIN_AREA = 0.04`, `MIN_SPAN = 0.55`.
- [ ] **Step 4:** tests pass.
- [ ] **Step 5: Calibrate on real frames.** Render the current times-i sheet
  (`cd reels/remotion && source ../find_chrome.sh && node tools/stills.mjs times-i <scratch>/before sheet`) and run the
  check on it and on the four reference frames in the session scratchpad (`ref/out/a-2.5.png`, `a-31.png`,
  `b-15.5.png`, `b-23.5.png`, measured with `measure` directly). Expected: times-i's number-line lines (`00`–`02`) fail;
  all four reference frames pass. Adjust the two constants only if needed to get that split; record the measured
  numbers in the module docstring.
- [ ] **Step 6:** add to `plan.sh check)`: `python3 tools/fill_check.py "$WORK/check/$SLUG/sheet" | tee -a "$LOG"`
  (with `set -o pipefail` behaviour matching the caption check line); usage comment at the top of plan.sh mentions it.
- [ ] **Step 7: Commit** `fill_check: fail sheet frames whose subject leaves the stage mostly empty`.

### Task 2: Kit — taller stage, heavier defaults, bloom, filled regions

**Files:**
- Modify: `reels/remotion/src/kit/tokens.ts` (`BAND.stage` → `{ top: 340, bottom: 1330 }`)
- Modify: `reels/remotion/src/kit/math.tsx`
- Modify: `reels/remotion/tools/thumb_check.py` docstring/constant (440 → 340)

**Interfaces:**
- Produces (math.tsx):
  - `GlowDefs` adds `<filter id="bloom">` (wide blur ≈ 28 + tight ≈ 6, merged over the source).
  - `Region: React.FC<{ P: Plane; pts: [number, number][]; color?: string; opacity?: number; edge?: boolean }>` —
    filled polygon of plane values, fill = `color` at 0.35 opacity with a radial highlight, `edge` (default true) draws a
    6 px glowing outline in `color`.
  - `Sector: React.FC<{ P: Plane; rad: number; a0: number; a1: number; color?: string; opacity?: number }>` — filled
    wedge from the origin (built on `Region`).
  - New defaults: `Arc` width 12, `Arrow` width 14, `Dot` r 22, `Grid` `opacity` default 0.4.
- [ ] **Step 1:** make the changes; `cd reels/remotion && npx tsc --noEmit` → clean.
- [ ] **Step 2:** `python3 tools/lint_reel.py src/reels/times-i` and `.../brachistochrone` → `lint ok`.
- [ ] **Step 3: Commit** `kit: taller stage, heavier strokes, bloom, Region/Sector fills`.

### Task 3: times-i as the worked example

**Files:**
- Modify: `reels/remotion/src/reels/times-i/Reel.tsx` (layout constants and drawing only; data.json, vo.json,
  script.json untouched)

- [ ] **Step 1:** Plane centred in the new band and as large as the safe width allows (`plane(540, 835, 115)`, r=4 →
  920 px). Grid only from the question line (`ask`) onward and only while the quarter turns run; number line ticks
  bigger (40 px). Each turn draws a `Sector` sweep (amber, then violet) behind its arc; the dot is the kit's new size;
  the start "3" is a thick amber bar from 0 to 3 on the number line (a `Region`), so the opening frame has a subject.
- [ ] **Step 2:** `npx tsc --noEmit` clean; `lint_reel.py` ok; render the sheet (as in Task 1 Step 5) to
  `<scratch>/after`; `fill_check.py <scratch>/after/sheet` → `fill check ok`; `caption_check.py <scratch>/after/capcheck`
  → ok.
- [ ] **Step 3:** look at `<scratch>/after/sheet.jpg` next to the old one; every line's frame shows what its line
  says (FORMAT.md contact-sheet rule).
- [ ] **Step 4:** brachistochrone: render its sheet and run `fill_check.py`. If any frame fails, enlarge its plane
  within the band (layout constant only) until it passes.
- [ ] **Step 5: Commit** `times-i, brachistochrone: fill the stage`.

### Task 4: FORMAT.md and RUNBOOK.md

**Files:**
- Modify: `FORMAT.md` (frame diagram: stage y 340–1330, no box; new section "Fill the frame" after "Colors mean things")
- Modify: `RUNBOOK.md` (the `check` step: fill check runs and what to do when it fails)

- [ ] **Step 1:** "Fill the frame" says, as rules: the subject spans most of the band (fill_check: ≥ MIN_SPAN of the
  band's width or height and ≥ MIN_AREA of its area lit, with the calibrated numbers); no box or always-on grid (axes or
  grid only in the lines that use them); filled areas (`Region`, `Sector`, bloom) carry colour, not hairlines; every line
  changes the picture; never pass the check with decoration. RUNBOOK: on failure, make the subject bigger or fill it —
  never add unrelated shapes.
- [ ] **Step 2:** `grep -n "440\|1290" FORMAT.md RUNBOOK.md reels/remotion/tools/*.py reels/remotion/src -r` → no stale
  band values left.
- [ ] **Step 3: Commit** `FORMAT, RUNBOOK: fill the frame`, push `main`.
