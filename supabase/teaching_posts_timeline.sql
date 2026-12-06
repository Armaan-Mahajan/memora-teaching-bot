-- PROPOSED (not applied). For Armaan to run in the Supabase SQL editor (memora-outreach, dtyiuknezuzqohdxicbg); the
-- routine never applies schema changes. Kept here as the record once applied.
--
-- For memora-improvement-bot (weekly), which lines a post's YouTube audience-retention curve up with what was on screen:
--   shape     the arc the script was written in (FORMAT.md "Shapes"), e.g. 'puzzle'
--   timeline  {"seconds": 31.2,
--              "lines": [{"id": "race", "at": 0.35, "dur": 4.8, "text": "Three ramps...", "tags": ["deadpan"]}, ...]}
--             when each voice line was said (seconds from the start of the reel) and its audio tags
-- tools/teach_sql.py sent writes both only once they exist, so runs work the same before and after this is applied.

alter table public.teaching_posts
  add column if not exists shape text,
  add column if not exists timeline jsonb
  check (timeline is null or jsonb_typeof(timeline) = 'object');
