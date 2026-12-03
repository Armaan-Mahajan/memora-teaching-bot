-- APPLIED (approved by Armaan, December 2026) as migration create_teaching_posts. The history table for teaching posts,
-- in the memora-outreach Supabase project (dtyiuknezuzqohdxicbg), beside outreach_reels. Kept here as the schema of
-- record: change it only with a new, approved migration.
--
-- One row per post sent for review (a post = one reel plus the carousel and single image cut from the same code).
-- Written only through the SQL tools/teach_sql.py prints (sent, then verdict); read by history.py's SELECT.

create table if not exists public.teaching_posts (
  id            bigint generated always as identity primary key,
  run_date      date        not null,                       -- IST date of the run
  post_no       smallint    not null check (post_no between 1 and 9),
  slug          text        not null,                       -- reel folder, e.g. brachistochrone
  topic_slug    text        not null,                       -- topics.json slug (no-repeat key)
  subject       text        not null check (subject in ('Math', 'Physics')),
  level         text        not null check (level in ('younger', 'upper', 'both')),
  tier          text        not null check (tier in ('hook', 'curriculum')),
  title         text        not null,                       -- hook title as shown (markup stripped)
  reveal        text,                                       -- the answer that replaces it
  vo_text       text        not null,                       -- full voiceover (repeat check)
  voice         text,                                       -- ElevenLabs voice name, null if silent
  seconds       numeric(5,1),
  delivered     text[]      not null default '{}',          -- subset of {reel, carousel, image}
  status        text        not null default 'sent' check (status in ('sent', 'approved', 'rejected')),
  posted_as     text[]      not null default '{}',          -- which of delivered Armaan posts
  caption       text,
  hashtags      text[]      not null default '{}',
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  unique (run_date, post_no)
);

-- history.py reads recent rows and per-topic recency
create index if not exists teaching_posts_created_at_idx on public.teaching_posts (created_at desc);
create index if not exists teaching_posts_topic_idx on public.teaching_posts (topic_slug, run_date desc);

-- Locked down: no policies, so the anon/authenticated API roles see nothing; the connector (postgres role) bypasses RLS.
alter table public.teaching_posts enable row level security;
