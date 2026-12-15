-- Staff queue: only logged-in staff can read bookings.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
--
-- To make someone staff (after adding them in Authentication -> Users):
--   insert into public.staff (user_id)
--   select id from auth.users where email = 'their.email@example.com';
--
-- To remove someone: delete their user in Authentication -> Users (their staff row goes too).

-- Who counts as staff.
create table public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- RLS on with no policies: nobody can read or change this list through the API.
-- Only the dashboard and is_staff() below can see it.
alter table public.staff enable row level security;

-- True if the person making the request is on the staff list.
-- security definer lets it look at public.staff without exposing that table.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- Logged-in staff may READ bookings. Nobody else may (patients book through the server).
-- There is still no insert/update/delete policy, so staff cannot change bookings through the API.
grant select on public.bookings to authenticated;

create policy "staff can read bookings"
  on public.bookings
  for select
  to authenticated
  using ((select public.is_staff()));
