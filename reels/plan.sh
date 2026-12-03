#!/usr/bin/env bash
# Memora teaching reels: the mechanical steps, one phase at a time. RUNBOOK.md has the whole procedure.
# A reel lives in reels/remotion/src/reels/<slug>/: script.json, compute.py, Reel.tsx (+ any ./*.tsx it imports);
# data.json and vo.json are generated.
#
#   bash reels/plan.sh setup                     install the renderer's packages (once per container)
#   bash reels/plan.sh validate <slug>           script check, compute + claims, voice timing, type-check, lint (seconds)
#   bash reels/plan.sh voice <slug> "<voice>"    ElevenLabs one take → aligned vo.json (then validates again)
#   bash reels/plan.sh check <slug>              contact sheet of stills → $WORK/check/<slug>/sheet.jpg (look at it)
#   bash reels/plan.sh render <slug>             MP4 + loudness + checks, carousel, image, thumbnail(s) + 3:4 crop check → $WORK/out/<slug>/
#   bash reels/plan.sh deliver <slug> <n> [date] named copies for review → $WORK/out/deliver/ (+ manifest.json for teach_sql.py)
#
# Temporary failures (network, 429, 5xx) are retried inside the voice step and logged to $WORK/retries.txt.
# A refused ElevenLabs key stops the voice phase at once (exit 2): that's a settings problem, not a retry.
# Env: WORK (default ~/teach-run) · ELEVENLABS_API_KEY only when run locally (the routine uses a network secret).
set -Eeuo pipefail
PHASE="${1:-}"; SLUG="${2:-}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; RM="$HERE/remotion"
WORK="${WORK:-$HOME/teach-run}"; mkdir -p "$WORK"; export RETRY_LOG="$WORK/retries.txt"; touch "$RETRY_LOG"
LOG="$WORK/run.log"; echo "### $(date -u +%H:%M:%S) plan.sh $*" >> "$LOG"
say() { echo "== $1" | tee -a "$LOG"; }
need_slug() { [ -n "$SLUG" ] && [ -d "$RM/src/reels/$SLUG" ] || { echo "usage: plan.sh $PHASE <slug>   (no folder src/reels/$SLUG)"; exit 2; }; }
quiet() { grep -v -e 'Detected differing memory' -e 'Memory reported by' -e 'inadvertently set the --memory' -e 'Using the lower amount' || true; }
D="$RM/src/reels/$SLUG"
# Chromium for Remotion: the pre-installed headless shell (the routine's network can't reach Remotion's browser download).
# Image layouts differ, so try each; if none exists Remotion falls back to downloading its own (needs open network).
CHROME_SHELL=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell \
  /opt/pw-browsers/chromium_headless_shell-*/chrome-linux/headless_shell /opt/pw-browsers/headless_shell_as_downloaded/chrome-headless-shell 2>/dev/null | head -1 || true)
export REMOTION_BROWSER="$CHROME_SHELL"
BROWSER_ARG=(); [ -n "$CHROME_SHELL" ] && BROWSER_ARG=(--browser-executable="$CHROME_SHELL")

validate() {
  say "validate $SLUG"
  cd "$RM"
  python3 tools/check_script.py "$D"
  (cd "$D" && python3 compute.py)
  if [ ! -f "$D/vo.json" ] || grep -q '"source": "estimate"' "$D/vo.json"; then python3 tools/estimate_vo.py "$D"; fi
  if [ -f "$D/take.json" ] && grep -q '"source": "elevenlabs"' "$D/vo.json"; then python3 tools/align_vo.py "$D" >/dev/null; fi   # script edits must match the take
  python3 tools/register_reels.py >/dev/null
  npx tsc -p . || { echo "type errors (above)"; exit 1; }
  python3 tools/lint_reel.py "$D"
  say "validate $SLUG: ok"
}

case "$PHASE" in
  setup)
    cd "$RM" && npm ci --no-audit --no-fund 2>&1 | tail -1
    python3 tools/register_reels.py ;;
  validate) need_slug; validate ;;
  voice)
    need_slug; VOICE="${3:-}"; [ -n "$VOICE" ] || { echo 'usage: plan.sh voice <slug> "<voice name from config.json>"'; exit 2; }
    say "voice $SLUG ($VOICE)"
    set +e; node "$HERE/voice/check.mjs"; rc=$?; set -e
    [ $rc -eq 0 ] || { echo "ElevenLabs check failed (exit $rc): no voice generated"; exit $rc; }
    node "$HERE/voice/take.mjs" "$D" "$VOICE"
    python3 "$RM/tools/align_vo.py" "$D"
    validate ;;
  check)
    need_slug; validate
    say "check $SLUG: stills"
    rm -rf "$WORK/check/$SLUG"; cd "$RM" && node tools/stills.mjs "$SLUG" "$WORK/check/$SLUG" sheet 2>&1 | quiet
    echo "look at $WORK/check/$SLUG/sheet.jpg before rendering" ;;
  render)
    need_slug; validate
    OUT="$WORK/out/$SLUG"; rm -rf "$OUT"; mkdir -p "$OUT"
    say "render $SLUG"
    cd "$RM" && npx remotion render src/index.ts "$SLUG" "$OUT/raw.mp4" --concurrency="$(nproc)" --log=error "${BROWSER_ARG[@]}" 2>&1 | quiet
    python3 tools/finish_render.py "$OUT/raw.mp4" "$D" "$OUT/$SLUG.mp4" && rm -f "$OUT/raw.mp4"
    node tools/stills.mjs "$SLUG" "$OUT" all 2>&1 | quiet
    [ -f "$OUT/thumbnail.jpg" ] || { echo "no thumbnail rendered (stills failed above?)"; exit 1; }
    python3 tools/thumb_check.py "$OUT"/thumbnail*.jpg | tee -a "$LOG"
    say "render $SLUG: $OUT" ;;
  deliver)
    # plan.sh deliver <slug> <post no> [date]   → $WORK/out/deliver/<date>-post <n>.mp4 / -image.png / -carousel.jpg|.zip + manifest.json
    need_slug; N="${3:-}"; [[ "$N" =~ ^[1-9]$ ]] || { echo 'usage: plan.sh deliver <slug> <post no 1-9> [YYYY-MM-DD]'; exit 2; }
    DATE="${4:-$(TZ=Asia/Kolkata date +%F)}"
    python3 "$RM/tools/deliver.py" "$DATE" "$N" "$SLUG" "$WORK" | tee -a "$LOG" ;;
  *) echo 'usage: plan.sh setup | validate <slug> | voice <slug> "<voice>" | check <slug> | render <slug> | deliver <slug> <n> [date]'; exit 2 ;;
esac
