-- ==========================================================================
-- EPM Triad — database schema and security rules
-- First migration. Run with `npx supabase db push` (hosted) or
-- `npx supabase migration up` (local).
-- ==========================================================================

create extension if not exists pgcrypto;

-- --------------------------------------------------------------------------
-- Articles (shown on the homepage and the Insights page)
-- --------------------------------------------------------------------------
create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 4 and 140),
  slug         text not null unique check (slug ~ '^[a-z0-9-]{3,90}$'),
  category     text not null default 'Property Management' check (char_length(category) <= 40),
  excerpt      text default '' check (char_length(excerpt) <= 240),
  body         text default '',
  cover_url    text default '' check (char_length(cover_url) <= 500),
  published    boolean not null default false,
  published_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- --------------------------------------------------------------------------
-- Contact requests from the website
-- --------------------------------------------------------------------------
create table if not exists public.inquiries (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 2 and 120),
  email         text not null check (
                  char_length(email) between 5 and 200
                  and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
                ),
  phone         text default '' check (char_length(phone) <= 40),
  property_type text default '' check (char_length(property_type) <= 40),
  message       text not null check (char_length(message) between 5 and 4000),
  status        text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at    timestamptz not null default now()
);

create index if not exists posts_published_idx on public.posts (published, published_at desc);
create index if not exists inquiries_created_idx on public.inquiries (created_at desc);
create index if not exists inquiries_status_idx on public.inquiries (status);

-- --------------------------------------------------------------------------
-- Keep updated_at current
-- --------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

-- --------------------------------------------------------------------------
-- Row-level security
-- Public visitors: read published posts only; send a request; nothing else.
-- Signed-in staff: full access. Only staff accounts exist (sign-ups are off).
-- --------------------------------------------------------------------------
alter table public.posts enable row level security;
alter table public.inquiries enable row level security;

revoke all on public.posts from anon;
revoke all on public.inquiries from anon;
revoke all on public.posts from authenticated;
revoke all on public.inquiries from authenticated;

grant select on public.posts to anon;
grant insert on public.inquiries to anon;

grant select, insert, update, delete on public.posts to authenticated;
grant select, insert, update, delete on public.inquiries to authenticated;

-- Posts: public can read published rows
drop policy if exists "Public can read published posts" on public.posts;
create policy "Public can read published posts"
on public.posts for select
to anon, authenticated
using (published = true);

-- Posts: staff have full access
drop policy if exists "Staff can read all posts" on public.posts;
create policy "Staff can read all posts"
on public.posts for select
to authenticated
using (true);

drop policy if exists "Staff can add posts" on public.posts;
create policy "Staff can add posts"
on public.posts for insert
to authenticated
with check (true);

drop policy if exists "Staff can update posts" on public.posts;
create policy "Staff can update posts"
on public.posts for update
to authenticated
using (true)
with check (true);

drop policy if exists "Staff can delete posts" on public.posts;
create policy "Staff can delete posts"
on public.posts for delete
to authenticated
using (true);

-- Inquiries: anyone may submit, but no one may read them without a login
drop policy if exists "Visitors can send a request" on public.inquiries;
create policy "Visitors can send a request"
on public.inquiries for insert
to anon, authenticated
with check (true);

drop policy if exists "Staff can read requests" on public.inquiries;
create policy "Staff can read requests"
on public.inquiries for select
to authenticated
using (true);

drop policy if exists "Staff can update requests" on public.inquiries;
create policy "Staff can update requests"
on public.inquiries for update
to authenticated
using (true)
with check (true);

drop policy if exists "Staff can delete requests" on public.inquiries;
create policy "Staff can delete requests"
on public.inquiries for delete
to authenticated
using (true);
