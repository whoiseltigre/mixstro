-- Security review M04 (first step): anyone could rewrite their own stored point as often as
-- they liked and ask distances_from_me() for whole miles to someone else after each move,
-- narrowing down where that person's point is (their typed neighborhood, or about 1 km around
-- where they tapped "Use my location").
--
-- - Members can move their own point at most 3 times in 24 hours. Setting it the first time and
--   re-saving the same point are free. The server (service role) isn't limited.
-- - Members can no longer delete their point (deleting and re-adding would reset the count).
--   Deleting the account still removes it.
-- Safe to run twice.

alter table public.profile_locations add column if not exists moves integer not null default 0;
alter table public.profile_locations add column if not exists moves_since timestamptz;

create or replace function public.profile_locations_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    new.moves := 0;
    new.moves_since := null;
    return new;
  end if;
  new.moves := old.moves;
  new.moves_since := old.moves_since;
  if new.lat is not distinct from old.lat and new.lng is not distinct from old.lng then return new; end if;
  if old.moves_since is null or old.moves_since < now() - interval '24 hours' then
    new.moves := 1;
    new.moves_since := now();
  elsif old.moves >= 3 then
    raise exception 'location changes are limited, try again tomorrow';
  else
    new.moves := old.moves + 1;
  end if;
  return new;
end $$;
revoke all on function public.profile_locations_limit() from public, anon, authenticated;

drop trigger if exists profile_locations_limit on public.profile_locations;
create trigger profile_locations_limit before insert or update on public.profile_locations
  for each row execute function public.profile_locations_limit();

drop policy if exists "Own location" on public.profile_locations;
drop policy if exists "read own location" on public.profile_locations;
drop policy if exists "add own location" on public.profile_locations;
drop policy if exists "update own location" on public.profile_locations;
create policy "read own location" on public.profile_locations for select to authenticated using (auth.uid() = profile_id);
create policy "add own location" on public.profile_locations for insert to authenticated with check (auth.uid() = profile_id);
create policy "update own location" on public.profile_locations for update to authenticated
  using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
revoke delete on public.profile_locations from anon, authenticated;
