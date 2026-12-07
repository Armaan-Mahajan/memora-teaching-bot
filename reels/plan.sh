#!/usr/bin/env bash
# Memora teaching reels: the mechanical steps, one phase at a time. RUNBOOK.md has the whole procedure.
# A reel lives in reels/remotion/src/reels/<slug>/: script.json, compute.py, Reel.tsx (+ any ./*.tsx it imports);
# data.json and vo.json are generated.
#
#   bash reels/plan.sh setup                     install the renderer's packages (once per container)
#   bash reels/plan.sh validate <slug>           script check, compute + claims, voice timing, type-check, lint (seconds)
#   bash reels/plan.sh voice <slug> "<voice>"    ElevenLabs one take → aligned vo.json (then validates again)
#   bash reels/plan.sh check <slug>              contact sheet of stills → $WORK/check/<slug>/sheet.jpg (look at it),
#                                                and the caption collision check (sheet frames + carousel/image slides)
#                                                and the fill check (the subject fills the stage on every line)
#   bash reels/plan.sh render <slug>             MP4 + loudness + checks, carousel, image, thumbnail(s) + 3:4 crop check → $WORK/out/<slug>/
#   bash reels/plan.sh deliver <slug> <n> [date] named copies for review → $WORK/out/deliver/ (+ manifest.json for teach_sql.py)
#   bash reels/plan.sh archive                   today's delivered reel code + voice takes → branch claude/posts-<date> (pushed)
#
# Temporary failures (network, 429, 5xx) are retried inside the voice step and logged to $WORK/retries.txt.
# A refused ElevenLabs key stops the voice phase at once (exit 2): that's a settings problem, not a retry.
# Env: WORK (default ~/teach-run) · ELEVENLABS_API_KEY only when run locally (the routine uses a network secret).
# RESTORE=1: re-render an archived post made before 3D (skips only lint_reel.py's 3D rules). Never for a new post.
# 3D layers render on the CPU through SwiftShader (--gl=swangle): a reel takes ~2.5× as long as a 2D one.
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
    python3 tools/caption_check.py "$WORK/check/$SLUG/capcheck" | tee -a "$LOG"
    python3 tools/fill_check.py "$WORK/check/$SLUG/sheet" | tee -a "$LOG"
    echo "look at $WORK/check/$SLUG/sheet.jpg before rendering" ;;
  render)
    need_slug; validate
    OUT="$WORK/out/$SLUG"; rm -rf "$OUT"; mkdir -p "$OUT"
    say "render $SLUG"
    cd "$RM" && npx remotion render src/index.ts "$SLUG" "$OUT/raw.mp4" --gl=swangle --concurrency="$(nproc)" --log=error "${BROWSER_ARG[@]}" 2>&1 | quiet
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
  archive)
    # plan.sh archive   → commits each delivered post's reel folder (script, compute, scene code, vo.json, take.json,
    # data.json) and its voice take (public/vo/<slug>.mp3, git-ignored, so forced) to branch claude/posts-<date> and pushes
    # it. Built in a temporary index: the working tree, the checked-out branch and main are never touched. Re-running
    # adds a commit on top of that day's branch (never a force push). To restore a post: check out its folder and mp3
    # from the branch into the same paths, then plan.sh render <slug>.
    M="$WORK/out/deliver/manifest.json"; [ -f "$M" ] || { echo "no $M: run plan.sh deliver first"; exit 2; }
    read -r DATE SLUGS < <(python3 -c "import json,sys; m=json.load(open(sys.argv[1])); print(m['date'], ' '.join(p['slug'] for p in m['posts']))" "$M")
    [ -n "$SLUGS" ] || { echo "manifest lists no posts"; exit 2; }
    B="claude/posts-$DATE"; R="$(git -C "$HERE" rev-parse --show-toplevel)"; cd "$R"
    PATHS=(); for s in $SLUGS; do
      [ -d "reels/remotion/src/reels/$s" ] || { echo "no reel folder for $s"; exit 2; }
      PATHS+=("reels/remotion/src/reels/$s"); [ -f "reels/remotion/public/vo/$s.mp3" ] && PATHS+=("reels/remotion/public/vo/$s.mp3"); done
    IDX="$(mktemp)"; trap 'rm -f "$IDX"' EXIT
    if git fetch -q origin "refs/heads/$B" 2>/dev/null; then PARENT=$(git rev-parse FETCH_HEAD); else PARENT=$(git rev-parse HEAD); fi
    GIT_INDEX_FILE="$IDX" git read-tree "$PARENT"
    GIT_INDEX_FILE="$IDX" git add -f -- "${PATHS[@]}"
    TREE=$(GIT_INDEX_FILE="$IDX" git write-tree)
    if [ "$TREE" = "$(git rev-parse "$PARENT^{tree}")" ]; then echo "archive: nothing new for $B"; exit 0; fi
    C=$(git commit-tree "$TREE" -p "$PARENT" -m "Posts for $DATE: $SLUGS (archive; not for main)")
    for i in 1 2 3 4; do git push -q origin "$C:refs/heads/$B" && break; [ $i = 4 ] && { echo "archive push failed"; exit 1; }; sleep $((2 ** i)); done
    say "archived $SLUGS → $B ($(git rev-parse --short "$C"))" ;;
  *) echo 'usage: plan.sh setup | validate <slug> | voice <slug> "<voice>" | check <slug> | render <slug> | deliver <slug> <n> [date] | archive'; exit 2 ;;
esac
