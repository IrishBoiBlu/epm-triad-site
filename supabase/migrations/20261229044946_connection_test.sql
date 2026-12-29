-- Temporary connection test. Remove this table after the check.
-- Anyone with the public key may read these rows; nobody may write them.

create table if not exists public.todos (
  id    uuid primary key default gen_random_uuid(),
  title text not null
);

insert into public.todos (title) values ('Connection test');

alter table public.todos enable row level security;

drop policy if exists "Anyone can read todos" on public.todos;
create policy "Anyone can read todos"
on public.todos for select
to anon, authenticated
using (true);

grant select on public.todos to anon;
