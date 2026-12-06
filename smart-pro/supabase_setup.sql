create table if not exists public.abf_owner_backups (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.abf_owner_backups enable row level security;
drop policy if exists "Owner can read own ABF backup" on public.abf_owner_backups;
create policy "Owner can read own ABF backup"
on public.abf_owner_backups for select
using (auth.uid() = owner_id);
drop policy if exists "Owner can insert own ABF backup" on public.abf_owner_backups;
create policy "Owner can insert own ABF backup"
on public.abf_owner_backups for insert
with check (auth.uid() = owner_id);
drop policy if exists "Owner can update own ABF backup" on public.abf_owner_backups;
create policy "Owner can update own ABF backup"
on public.abf_owner_backups for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

-- Allow only authenticated owner sessions to use the backup table.
revoke all on table public.abf_owner_backups from anon;
grant select, insert, update on table public.abf_owner_backups to authenticated;
