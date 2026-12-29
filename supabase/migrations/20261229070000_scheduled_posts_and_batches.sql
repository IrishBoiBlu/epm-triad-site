-- ==========================================================================
-- Scheduled articles and staff "generate 3 posts" requests.
-- ==========================================================================

-- Public readers see a post only from its publish date onward.
-- Staff still see every post through the "Staff can read all posts" policy.
drop policy if exists "Public can read published posts" on public.posts;
create policy "Public can read published posts"
on public.posts for select
to anon
using (published = true and published_at <= now());

-- --------------------------------------------------------------------------
-- Requests from the staff dashboard: "generate and schedule 3 posts".
-- The scheduled GitHub job picks up a queued request and writes the drafts.
-- --------------------------------------------------------------------------
create table if not exists public.article_batches (
  id           uuid primary key default gen_random_uuid(),
  requested_by text default '' check (char_length(requested_by) <= 200),
  post_count   integer not null default 3 check (post_count between 1 and 5),
  status       text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  message      text default '',
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz
);

create index if not exists article_batches_status_idx on public.article_batches (status, created_at);

alter table public.article_batches enable row level security;

revoke all on public.article_batches from anon;
revoke all on public.article_batches from authenticated;
grant select, insert on public.article_batches to authenticated;
grant all on public.article_batches to service_role;

-- Staff can queue a request and see the queue. Only the scheduled job
-- (service key) changes the status.
drop policy if exists "Staff can read batches" on public.article_batches;
create policy "Staff can read batches"
on public.article_batches for select
to authenticated
using (true);

drop policy if exists "Staff can queue batches" on public.article_batches;
create policy "Staff can queue batches"
on public.article_batches for insert
to authenticated
with check (true);
