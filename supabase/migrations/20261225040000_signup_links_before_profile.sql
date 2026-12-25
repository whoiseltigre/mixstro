-- Tracking links, fixed (follows 20261225030000_signup_links.sql): a new member's profile row is only
-- written when they finish signup, so the link is now noted against their account (auth.users)
-- as soon as signup starts. That way people who start but don't finish are counted too, and the
-- code is never dropped. signup_sources.profile_id keeps its name: it is the account id, the same
-- id their profile gets.

alter table public.signup_sources drop constraint if exists signup_sources_profile_id_fkey;
alter table public.signup_sources
  add constraint signup_sources_profile_id_fkey foreign key (profile_id) references auth.users (id) on delete cascade;

-- save_signup_source replaces note_signup_source. It returns true once this account has a link
-- noted (now or earlier), so the browser keeps the code until it is really saved. Only for accounts
-- made in the last 7 days.
drop function if exists public.note_signup_source(text);
create or replace function public.save_signup_source(p_code text)
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null or p_code is null or p_code !~ '^[a-z0-9][a-z0-9_-]{0,39}$' then return false; end if;
  insert into public.signup_sources (profile_id, code)
  select u.id, p_code from auth.users u
  where u.id = auth.uid() and u.created_at > now() - interval '7 days'
  on conflict (profile_id) do nothing;
  return exists (select 1 from public.signup_sources where profile_id = auth.uid());
end;
$$;
revoke all on function public.save_signup_source(text) from public, anon;
grant execute on function public.save_signup_source(text) to authenticated;

-- Pulse by link, counting every new account (finished or not). "Finished" = profile saved.
create or replace function public.link_pulse()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if not public.can_view_pulse() then return null; end if;

  with
  excluded as (
    select profile_id from public.metrics_excluded
    union select profile_id from public.pulse_viewers
  ),
  people as (
    select
      u.id,
      coalesce(s.code, case when p.invite_source is not null then 'member:' || p.invite_source end) as code,
      p.onboarded_at is not null as finished,
      u.created_at < now() - interval '7 days' as week1_known,
      exists (
        select 1 from public.connections c
        where (c.from_id = u.id or c.to_id = u.id)
          and exists (select 1 from public.messages m where m.connection_id = c.id and m.sender_id = u.id
                      and m.created_at < u.created_at + interval '7 days')
          and exists (select 1 from public.messages m where m.connection_id = c.id and m.sender_id <> u.id
                      and m.created_at < u.created_at + interval '7 days')
      ) as chatted
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.signup_sources s on s.profile_id = u.id
    where u.created_at > now() - interval '90 days'
      and u.id not in (select profile_id from excluded)
  ),
  by_code as (
    select
      code,
      count(*) as signups,
      count(*) filter (where finished) as finished,
      count(*) filter (where week1_known) as week1_known,
      count(*) filter (where week1_known and chatted) as chatted
    from people group by code
  ),
  clicks as (
    select code, sum(n)::int as taps, min(day) as first_day
    from public.link_clicks where day > current_date - 90 group by code
  ),
  links as (
    select
      coalesce(c.code, b.code) as code,
      coalesce(c.taps, 0) as taps,
      c.first_day,
      coalesce(b.signups, 0) as signups,
      coalesce(b.finished, 0) as finished,
      coalesce(b.week1_known, 0) as week1_known,
      coalesce(b.chatted, 0) as chatted
    from clicks c full join by_code b on b.code = c.code
  )
  select jsonb_build_object(
    'days', 90,
    'links', coalesce((select jsonb_agg(to_jsonb(l) order by l.signups desc, l.taps desc, l.code)
                       from links l where l.code is not null), '[]'::jsonb),
    'unknown', coalesce((select to_jsonb(l) from links l where l.code is null), null)
  ) into result;
  return result;
end;
$$;
revoke all on function public.link_pulse() from public, anon;
grant execute on function public.link_pulse() to authenticated;
