-- Players, their saved progress and online duels.
-- Browsers may read their own rows only. Duels are changed only by the "duel" Edge Function.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 20),
  wins int not null default 0,
  losses int not null default 0,
  created_at timestamptz not null default now()
);

create table public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null check (octet_length(data::text) < 150000),
  updated_at timestamptz not null default now()
);

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'done')),
  p0 uuid not null references public.profiles on delete cascade,
  p1 uuid references public.profiles on delete cascade,
  deck0 jsonb not null,
  -- Holds both hands and both decks, so no browser may read it.
  match jsonb,
  version int not null default 0,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create unique index one_open_duel_as_host on public.duels (p0) where status <> 'done';
create unique index one_open_duel_as_guest on public.duels (p1) where status <> 'done';
create index duels_p1 on public.duels (p1);
create index duels_p0 on public.duels (p0);

-- What each player may see of a duel.
create table public.duel_views (
  duel uuid not null references public.duels on delete cascade,
  player uuid not null references public.profiles on delete cascade,
  view jsonb not null,
  primary key (duel, player)
);
create index duel_views_player on public.duel_views (player);

alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.duels enable row level security;
alter table public.duel_views enable row level security;

revoke all on public.profiles, public.saves, public.duels, public.duel_views from anon, authenticated;
grant select on public.profiles, public.duel_views to authenticated;
grant select, insert, update on public.saves to authenticated;
grant all on public.profiles, public.saves, public.duels, public.duel_views to service_role;

create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "read own save" on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy "create own save" on public.saves for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own save" on public.saves for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "read own view" on public.duel_views for select to authenticated using (player = (select auth.uid()));

alter publication supabase_realtime add table public.duel_views;

create function public.add_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare wanted text := left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 20);
begin
  insert into public.profiles (id, name) values (new.id, case when char_length(wanted) < 2 then 'Player' else wanted end);
  return new;
end $$;
revoke execute on function public.add_profile() from public, anon, authenticated;
create trigger add_profile after insert on auth.users for each row execute function public.add_profile();

-- Stores one step of a duel and both players' views together. Returns false if another step came first.
create function public.commit_duel(
  p_id uuid, p_version int, p_from text, p_guest uuid, p_match jsonb, p_view0 jsonb, p_view1 jsonb, p_winner int
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare d public.duels;
begin
  update public.duels set match = p_match, version = p_version + 1, p1 = coalesce(p1, p_guest),
    status = case when p_winner is null then 'playing' else 'done' end
  where id = p_id and version = p_version and status = p_from returning * into d;
  if not found then return false; end if;
  insert into public.duel_views (duel, player, view) values (d.id, d.p0, p_view0), (d.id, d.p1, p_view1)
    on conflict (duel, player) do update set view = excluded.view;
  if p_winner is not null then
    update public.profiles set wins = wins + 1 where id = case p_winner when 0 then d.p0 else d.p1 end;
    update public.profiles set losses = losses + 1 where id = case p_winner when 0 then d.p1 else d.p0 end;
  end if;
  return true;
end $$;
revoke execute on function public.commit_duel from public, anon, authenticated;
grant execute on function public.commit_duel to service_role;
