-- PROPOSED, NOT APPLIED. Armaan runs this in the Supabase SQL editor (memora-outreach, dtyiuknezuzqohdxicbg) once he
-- approves it; the routine never applies schema changes.
--
-- Stores what each approved post was published with, per platform:
--   {"instagram": {"cover_title": "...", "caption": "...", "hashtags": ["#...", ..., "#memora"]},
--    "youtube":   {"title": "... #shorts #physics #brachistochrone", "description": "...", "hashtags": ["#...", "#...", "#memora"],
--                  "tags": ["...", ..., "memora"]}}          (youtube only when the post went out as a reel)
-- The existing caption / hashtags columns keep the Instagram caption and hashtags, so history.py is unaffected.
-- tools/teach_sql.py verdict writes this column only if it exists, so runs work before and after this is applied.

alter table public.teaching_posts
  add column if not exists platforms jsonb
  check (platforms is null or jsonb_typeof(platforms) = 'object');
