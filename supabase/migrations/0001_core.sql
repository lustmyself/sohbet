-- Accounts, chats and daily allowances.
-- Users can read their own data; plan and usage can only change through
-- server-side functions, so nobody can give themselves Premium or reset limits.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  premium_until timestamptz,
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  character_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_user_idx on public.conversations (user_id, updated_at desc);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'char')),
  text text not null check (char_length(text) <= 4000),
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, id);
create index messages_user_idx on public.messages (user_id);

create table public.daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default ((now() at time zone 'Europe/Istanbul')::date),
  messages int not null default 0,
  voices int not null default 0,
  primary key (user_id, day)
);

-- Limits live in one place so they can be tuned without code changes.
create table public.plan_limits (
  plan text primary key,
  messages_per_day int not null,
  voices_per_day int not null
);
insert into public.plan_limits values ('free', 15, 0), ('premium', 200, 25);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.daily_usage enable row level security;
alter table public.plan_limits enable row level security;

create policy "own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own conversations read" on public.conversations for select to authenticated using ((select auth.uid()) = user_id);
create policy "own conversations create" on public.conversations for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own conversations delete" on public.conversations for delete to authenticated using ((select auth.uid()) = user_id);
create policy "own messages read" on public.messages for select to authenticated using ((select auth.uid()) = user_id);
create policy "own messages create" on public.messages for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = (select auth.uid()))
);
create policy "own usage read" on public.daily_usage for select to authenticated using ((select auth.uid()) = user_id);
create policy "limits readable" on public.plan_limits for select to anon, authenticated using (true);

-- New sign-ups get a free profile.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Uses one message or voice from today's allowance, atomically.
-- Returns how many are left, or -1 if the allowance is already used up.
create function public.consume_allowance(kind text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Europe/Istanbul')::date;
  user_plan text;
  lim int;
  used int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if kind not in ('message', 'voice') then raise exception 'bad kind'; end if;

  select case when p.plan = 'premium' and (p.premium_until is null or p.premium_until > now())
              then 'premium' else 'free' end
    into user_plan from public.profiles p where p.id = uid;
  select case when kind = 'message' then l.messages_per_day else l.voices_per_day end
    into lim from public.plan_limits l where l.plan = coalesce(user_plan, 'free');

  insert into public.daily_usage (user_id, day) values (uid, today) on conflict do nothing;

  if kind = 'message' then
    update public.daily_usage set messages = messages + 1
      where user_id = uid and day = today and messages < lim returning messages into used;
  else
    update public.daily_usage set voices = voices + 1
      where user_id = uid and day = today and voices < lim returning voices into used;
  end if;

  if used is null then return -1; end if;
  return lim - used;
end;
$$;
revoke execute on function public.consume_allowance(text) from public, anon;
grant execute on function public.consume_allowance(text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
