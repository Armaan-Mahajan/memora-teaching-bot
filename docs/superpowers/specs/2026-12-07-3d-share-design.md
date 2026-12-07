# 3D share of topics (design, small change)

## Why
Armaan (2026-12-07): make full-3D topics more common, a **60/40 split** between 3D and 2D topics. The Learning Bot runs
every other night (it alternates with outreach), so the split must hold whatever the cadence and posts per run.

## Goals
- About 60% of posts are `visual: "3d"` topics (orbit camera, like mobius-one-side); 40% are 2D/sim (flat camera with
  its one 3D moment).
- Enough 3D topics that the split doesn't run dry: ~40 more, a good share Physics (subjects alternate).

## Non-goals / anti-goals
- Relabelling naturally flat topics as 3D to hit the number (3D as decoration is an anti-goal of the 3D design).
- Changing subject or tier alternation, shapes, or the 180/21-day repeat rules.

## Approaches
1. **Count from history (picked).** Each pick looks at the last 10 posts (topic → `visual` via topics.json) plus today's
   earlier picks and wants 3D while the 3D count is below 60% of (count + 1). Holds at any cadence or posts per run, and
   corrects itself after a day that had to fall back.
2. Date cycle (like shapes): simple, but aliases with an every-other-day schedule and never catches up after a fallback.

## Design
- `history.py assign`: subject first (Math/Physics alternate, as now), then visual (3D or not), then tier. If no free
  topic matches, fall back in that order; a run never skips a post because no 3D topic is free.
- `"3d"` counts as 3D; `"2d"` and `"sim"` count as 2D. Posts whose topic isn't in topics.json don't count.
- Every post row counts (sent, approved, rejected): the split is about what the routine makes. *(Builder's call.)*
- `TARGET_3D = 0.6`, `WINDOW = 10` in history.py.
- topics.json: ~37 new 3D topics (each with a computable claim) and `newtons-cannon` relabelled 3D (a globe). Armaan
  asked for them; he can strike any from the list.
