-- KatTracker Patch 2.0: Friends & Cloud
-- Run this in Supabase SQL Editor (or via connected Vercel/Supabase project).

create extension if not exists pgcrypto;

-- 1. Profiles (public-to-friends athletic card, live status & username cooldown)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  username_last_changed_at timestamptz,
  level integer not null default 1,
  xp integer not null default 0,
  streak integer not null default 0,
  total_workouts integer not null default 0,
  kat_data jsonb not null default '{}'::jsonb,
  monster_collection jsonb not null default '{}'::jsonb,
  strength_ranks jsonb not null default '[]'::jsonb,
  prs_data jsonb not null default '[]'::jsonb,
  is_working_out boolean not null default false,
  last_workout_at timestamptz,
  current_workout_started_at timestamptz,
  current_workout_name text,
  allow_friend_requests boolean not null default true,
  is_hidden_bot boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists current_workout_name text;
alter table public.profiles add column if not exists allow_friend_requests boolean not null default true;
alter table public.profiles alter column allow_friend_requests set default true;
update public.profiles set allow_friend_requests = true where allow_friend_requests is null;
alter table public.profiles add column if not exists is_hidden_bot boolean not null default false;
alter table public.profiles add column if not exists is_admin boolean not null default false;

create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username));

-- 2. Full 1:1 user_data snapshot for cross-device / reinstall restore
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Completed workouts per user (read-only for accepted friends)
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_key text not null,
  date_str text not null,
  performed_at timestamptz not null default now(),
  duration_seconds integer not null default 0,
  title text not null default 'Workout',
  color text,
  note text,
  exercises jsonb not null default '[]'::jsonb,
  total_sets integer not null default 0,
  total_volume numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, session_key)
);

create index if not exists workouts_user_performed_idx
  on public.workouts (user_id, performed_at desc);

-- 4. Friendships
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

create index if not exists friendships_requester_idx on public.friendships (requester_id, status);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id, status);

-- Helper: check accepted friendship between auth.uid() and target user
create or replace function public.are_accepted_friends(p_other_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = auth.uid() and f.addressee_id = p_other_id)
        or (f.addressee_id = auth.uid() and f.requester_id = p_other_id)
      )
  );
$$;

-- Helper: safely check whether auth.uid() (or p_requester_id) can send a friend request to p_addressee_id
-- SECURITY DEFINER avoids public.profiles SELECT RLS hiding non-friends during friendships INSERT checks.
create or replace function public.can_receive_friend_request(
  p_addressee_id uuid,
  p_requester_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_requester_id is not null
    and p_addressee_id is not null
    and p_requester_id <> p_addressee_id
    and exists (
      select 1
      from public.profiles t
      where t.id = p_addressee_id
        and coalesce(t.allow_friend_requests, true) = true
        and (
          coalesce(t.is_hidden_bot, false) = false
          or exists (
            select 1
            from public.profiles me
            where me.id = p_requester_id
              and (coalesce(me.is_hidden_bot, false) = true or coalesce(me.is_admin, false) = true)
          )
        )
    );
$$;

grant execute on function public.can_receive_friend_request(uuid, uuid) to authenticated;

-- Helper: exact username availability check for Sign-Up & Username Change (returns boolean only)
create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles p
    where lower(p.username) = lower(trim(p_username))
  );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;

-- Helper: exact username search for adding friends (hides hidden bots from normal users)
create or replace function public.find_user_by_username(p_username text)
returns table (
  id uuid,
  username text,
  level integer,
  xp integer
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.level, p.xp
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and lower(p.username) = lower(trim(p_username))
    and (
      coalesce(p.is_hidden_bot, false) = false
      or exists (
        select 1 from public.profiles me
        where me.id = auth.uid()
          and (coalesce(me.is_hidden_bot, false) = true or coalesce(me.is_admin, false) = true)
      )
    )
  limit 1;
$$;

grant execute on function public.find_user_by_username(text) to authenticated;

-- Helper: alphabetical prefix search for adding friends (hides hidden bots from normal users)
create or replace function public.search_users_by_prefix(p_query text, p_limit integer default 12)
returns table (
  id uuid,
  username text,
  level integer,
  xp integer
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.level, p.xp
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and length(trim(coalesce(p_query, ''))) > 0
    and p.username ilike (replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%')
    and (
      coalesce(p.is_hidden_bot, false) = false
      or exists (
        select 1 from public.profiles me
        where me.id = auth.uid()
          and (coalesce(me.is_hidden_bot, false) = true or coalesce(me.is_admin, false) = true)
      )
    )
  order by lower(p.username) asc
  limit least(greatest(coalesce(p_limit, 12), 1), 30);
$$;

grant execute on function public.search_users_by_prefix(text, integer) to authenticated;

-- Helper: verify secret code server-side to mark current profile as admin (for video/testing showcase bots)
create or replace function public.unlock_admin_mode(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  if lower(trim(coalesce(p_code, ''))) <> 'kat likes feet' then
    return false;
  end if;
  update public.profiles
  set is_admin = true, updated_at = now()
  where id = auth.uid();
  return true;
end;
$$;

grant execute on function public.unlock_admin_mode(text) to authenticated;

-- Helper: fetch pending incoming & outgoing friend requests with requester/addressee basic info
create or replace function public.list_pending_friend_requests()
returns table (
  friendship_id uuid,
  requester_id uuid,
  addressee_id uuid,
  status text,
  created_at timestamptz,
  peer_id uuid,
  peer_username text,
  peer_level integer,
  direction text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    f.id as friendship_id,
    f.requester_id,
    f.addressee_id,
    f.status,
    f.created_at,
    case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as peer_id,
    p.username as peer_username,
    p.level as peer_level,
    case when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end as direction
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() is not null
    and f.status = 'pending'
    and (f.requester_id = auth.uid() or f.addressee_id = auth.uid())
  order by f.created_at desc;
$$;

grant execute on function public.list_pending_friend_requests() to authenticated;

-- Helper: resolve current auth email for a username (keeps login working seamlessly even after username changes)
create or replace function public.resolve_login_email(p_username text)
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = lower(trim(p_username))
  limit 1;
$$;

grant execute on function public.resolve_login_email(text) to anon, authenticated;

-- Server-side enforcement: username can only be changed once every 7 days
create or replace function public.enforce_username_change_cooldown()
returns trigger
language plpgsql
as $$
begin
  if new.username is distinct from old.username then
    if old.username_last_changed_at is not null
       and old.username_last_changed_at > (now() - interval '7 days') then
      raise exception 'USERNAME_COOLDOWN: Username can only be changed once every 7 days.';
    end if;
    new.username_last_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_username_change_cooldown on public.profiles;
create trigger trg_enforce_username_change_cooldown
  before update on public.profiles
  for each row
  execute function public.enforce_username_change_cooldown();

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.user_data enable row level security;
alter table public.workouts enable row level security;
alter table public.friendships enable row level security;

-- profiles policies
drop policy if exists "profiles_select_self_or_accepted_friend" on public.profiles;
create policy "profiles_select_self_or_accepted_friend"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.are_accepted_friends(id));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- user_data policies (strictly private to owner)
drop policy if exists "user_data_all_self" on public.user_data;
create policy "user_data_all_self"
  on public.user_data for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- workouts policies (owner write, accepted friends read-only)
drop policy if exists "workouts_select_self_or_friend" on public.workouts;
create policy "workouts_select_self_or_friend"
  on public.workouts for select
  to authenticated
  using (auth.uid() = user_id or public.are_accepted_friends(user_id));

drop policy if exists "workouts_insert_self" on public.workouts;
create policy "workouts_insert_self"
  on public.workouts for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "workouts_update_self" on public.workouts;
create policy "workouts_update_self"
  on public.workouts for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "workouts_delete_self" on public.workouts;
create policy "workouts_delete_self"
  on public.workouts for delete
  to authenticated
  using (auth.uid() = user_id);

-- friendships policies
drop policy if exists "friendships_select_participant" on public.friendships;
create policy "friendships_select_participant"
  on public.friendships for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "friendships_insert_requester" on public.friendships;
create policy "friendships_insert_requester"
  on public.friendships for insert
  to authenticated
  with check (
    auth.uid() = requester_id
    and requester_id <> addressee_id
    and status = 'pending'
    and public.can_receive_friend_request(addressee_id, auth.uid())
  );

drop policy if exists "friendships_update_participant" on public.friendships;
create policy "friendships_update_participant"
  on public.friendships for update
  to authenticated
  using (auth.uid() = addressee_id or auth.uid() = requester_id)
  with check (auth.uid() = addressee_id or auth.uid() = requester_id);

drop policy if exists "friendships_delete_participant" on public.friendships;
create policy "friendships_delete_participant"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);
