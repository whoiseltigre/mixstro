-- Tracking links: which ad, video, creator or post each new member came from.
--
-- A tracking link is app.mixstro.com/go/<code> (mixstro.com/go/<code> forwards there). Opening it
-- counts a tap for that code (link_clicks, totals per day, nothing about the person) and remembers
-- the code in a cookie for 30 days. When that person signs up, note_signup_source() saves the code
-- once on their account (signup_sources). Pulse shows, per code: taps, sign-ups, finished profiles
-- and how many got into a two-way chat in their first 7 days.
--
-- Nothing here is readable by members; only the security definer functions below touch it.

create table if not exists public.link_clicks (
  day date not null default current_date,
  code text not null check (code ~ '^[a-z0-9][a-z0-9_-]{0,39}$'),
  n int not null default 0,
  primary key (day, code)
);
alter table public.link_clicks enable row level security;
revoke all on public.link_clicks from anon, authenticated;

create table if not exists public.signup_sources (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null check (code ~ '^[a-z0-9][a-z0-9_-]{0,39}$'),
  created_at timestamptz not null default now()
);
create index if not exists signup_sources_code_idx on public.signup_sources (code);
alter table public.signup_sources enable row level security;
revoke all on public.signup_sources from anon, authenticated;

-- One tap on a tracking link. Only the server's /go route calls it (service role).
create or replace function public.link_click(p_code text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if p_code is null or p_code !~ '^[a-z0-9][a-z0-9_-]{0,39}$' then return; end if;
  insert into public.link_clicks (day, code, n) values (current_date, p_code, 1)
  on conflict (day, code) do update set n = public.link_clicks.n + 1;
end;
$$;
revoke all on function public.link_click(text) from public, anon, authenticated;
grant execute on function public.link_click(text) to service_role;

-- Signup notes the link that brought you, once, and only for an account made in the last 7 days
-- (so a long-time member who taps an ad later isn't counted as that ad's sign-up).
create or replace function public.note_signup_source(p_code text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null or p_code is null or p_code !~ '^[a-z0-9][a-z0-9_-]{0,39}$' then return; end if;
  insert into public.signup_sources (profile_id, code)
  select p.id, p_code from public.profiles p
  where p.id = auth.uid() and p.created_at > now() - interval '7 days'
  on conflict (profile_id) do nothing;
end;
$$;
revoke all on function public.note_signup_source(text) from public, anon;
grant execute on function public.note_signup_source(text) to authenticated;

-- Pulse: the last 90 days by link. "Chatted" = in their first 7 days, a 1:1 conversation where
-- both they and the other person sent a message. Owner and test accounts are left out.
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
      p.id,
      coalesce(s.code, case when p.invite_source is not null then 'member:' || p.invite_source end) as code,
      p.onboarded_at is not null as finished,
      p.created_at < now() - interval '7 days' as week1_known,
      exists (
        select 1 from public.connections c
        where (c.from_id = p.id or c.to_id = p.id)
          and exists (select 1 from public.messages m where m.connection_id = c.id and m.sender_id = p.id
                      and m.created_at < p.created_at + interval '7 days')
          and exists (select 1 from public.messages m where m.connection_id = c.id and m.sender_id <> p.id
                      and m.created_at < p.created_at + interval '7 days')
      ) as chatted
    from public.profiles p
    left join public.signup_sources s on s.profile_id = p.id
    where p.created_at > now() - interval '90 days'
      and p.id not in (select profile_id from excluded)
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
