-- Security review M02: early sign-ups gave a full birthday, kept on public.profiles after the
-- "I'm 18 or older" checkbox replaced it (20261029030000). Any signed-in member can read finished
-- profile rows directly, birthday included. The app never reads it.
--
-- 1. Those accounts count as adult-confirmed from sign-up (the birthday check required 18+).
-- 2. The dates move to a table no member can read (service role only), so nothing is lost
--    and they can be deleted later in one statement.
-- 3. The birthday column is dropped from profiles (and the discoverable_profiles view built on it);
--    adult_confirmed_at is now required.
-- Safe to run twice.

create table if not exists public.legacy_birthdays (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  birthday date not null,
  moved_at timestamptz not null default now()
);
alter table public.legacy_birthdays enable row level security;
revoke all on table public.legacy_birthdays from public, anon, authenticated;
grant select, insert, update, delete on table public.legacy_birthdays to service_role;

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'birthday') then
    execute $q$
      insert into public.legacy_birthdays (profile_id, birthday)
      select id, birthday from public.profiles where birthday is not null
      on conflict (profile_id) do nothing
    $q$;
    execute $q$
      update public.profiles set adult_confirmed_at = created_at
      where adult_confirmed_at is null and birthday is not null
    $q$;
    alter table public.profiles drop constraint if exists profiles_adult_check;
    -- discoverable_profiles is select * from profiles, so it carried birthday too. Rebuilt below.
    drop view if exists public.discoverable_profiles;
    alter table public.profiles drop column birthday;
  end if;
end $$;

-- Same view as 20261126000000_core_loop.sql, now without birthday.
create or replace view public.discoverable_profiles with (security_invoker = true) as
  select * from public.profiles
  where onboarded_at is not null and last_active_at > now() - interval '30 days';
grant select on public.discoverable_profiles to authenticated, service_role;

alter table public.profiles drop constraint if exists profiles_adult_confirmed;
alter table public.profiles add constraint profiles_adult_confirmed check (adult_confirmed_at is not null);
