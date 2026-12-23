-- Google hands over a person's real name. Opponents see player names, so those players start as "Player" and choose one.
create or replace function public.add_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare wanted text := '';
begin
  if new.raw_app_meta_data ->> 'provider' = 'email' then
    wanted := left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 20);
  end if;
  insert into public.profiles (id, name) values (new.id, case when char_length(wanted) < 2 then 'Player' else wanted end);
  return new;
end $$;

alter table public.profiles add constraint name_is_visible check (char_length(btrim(name)) >= 2);
grant update (name) on public.profiles to authenticated;
create policy "change own name" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
