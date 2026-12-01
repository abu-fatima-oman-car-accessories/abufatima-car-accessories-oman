-- ABU FATIMA authentication foundation for Supabase.
-- Run in the Supabase SQL Editor. Review AUTHENTICATION_SETUP.md first.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'customer' check (role in ('owner','staff','customer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- A signed-in user can read only their own profile. There is deliberately
-- no client INSERT/UPDATE/DELETE policy: users cannot promote themselves.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);

-- Grant only the read operation required by the signed-in account screen.
-- RLS still limits each authenticated user to their own profile row.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Example role-aware policy helper for future business tables:
-- (Use inside each table's RLS policy; never rely on front-end role checks.)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid()
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

-- No service_role key belongs in the website. Assign the first owner and staff
-- using the trusted Supabase SQL Editor after their Auth users have been invited.
