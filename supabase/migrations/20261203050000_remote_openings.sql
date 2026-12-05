-- Remote openings. Tester feedback: "How far they can be" (5/10/15/25 mi) had no option for a
-- remote collab or session. An opening can now be remote: it shows to musicians anywhere, its
-- "people to meet" list and its alerts ignore distance (nearest first when both locations are
-- known), and the poster doesn't need a saved location for it. Distance openings are unchanged.
-- Safe to run twice.

-- 1) The flag ---------------------------------------------------------------------------------
alter table public.board_posts add column if not exists remote boolean not null default false;

-- 2) Who to meet for an opening -----------------------------------------------------------------
-- Same eligibility and ranking as 20261125020000_openings.sql. A remote opening skips the radius,
-- includes people without a saved location, and works when the poster has none either.
create or replace function public.opening_candidates(p_post bigint, p_limit integer default 5)
returns table (profile_id uuid, miles integer, reciprocal boolean, shared_days text[], shared_artists integer, state text)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  post public.board_posts;
  me uuid := auth.uid();
  here public.profile_locations;
  n integer;
begin
  select * into post from public.board_posts where id = p_post;
  if not found or post.needed_role is null then return; end if;
  if me is null or not public.can_manage_post(p_post) then raise exception 'not yours'; end if;
  if post.status <> 'open' or post.expires_at <= now() then
    return query select null::uuid, null::integer, null::boolean, null::text[], null::integer, 'closed'::text;
    return;
  end if;
  select * into here from public.profile_locations pl where pl.profile_id = post.author_id;
  if not found and not post.remote then
    return query select null::uuid, null::integer, null::boolean, null::text[], null::integer, 'no_location'::text;
    return;
  end if;

  return query
  with eligible as (
    select p.id,
      case when here.lat is null or l.lat is null then null
        else greatest(1, round(3958.8 * 2 * asin(sqrt(
          power(sin(radians(l.lat - here.lat) / 2), 2)
          + cos(radians(here.lat)) * cos(radians(l.lat)) * power(sin(radians(l.lng - here.lng) / 2), 2)
        ))))::integer end as mi,
      p.alert_roles, p.play_days
    from public.profiles p
    left join public.profile_locations l on l.profile_id = p.id
    where p.onboarded_at is not null and p.last_active_at > now() - interval '60 days'
      and p.id <> post.author_id
      and (post.remote or l.profile_id is not null)
      and p.instruments && coalesce(post.needed_instruments, array[post.needed_role])
      and not exists (select 1 from public.blocks b where (b.blocker_id = post.author_id and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = post.author_id))
      and not exists (select 1 from public.connections c where least(c.from_id, c.to_id) = least(post.author_id, p.id) and greatest(c.from_id, c.to_id) = greatest(post.author_id, p.id))
  ),
  near as (
    select e.* from eligible e
    where post.remote
      or e.mi <= coalesce(post.radius_mi, (select radius_mi from public.profiles where id = post.author_id), 25)
  ),
  ranked as (
    select n.id, n.mi,
      (post.offered_role is not null and (
         coalesce(post.offered_role = any (n.alert_roles), false)
         or exists (select 1 from public.board_posts o where o.author_id = n.id and o.needed_role = post.offered_role and o.status = 'open' and o.expires_at > now())
      )) as recip,
      array(select d from unnest(post.rehearsal_days) d where d = any (n.play_days) order by array_position(array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], d)) as days,
      (select count(*)::integer from public.influences a join public.influences b on b.artist_id = a.artist_id
        where a.profile_id = post.author_id and b.profile_id = n.id) as artists
    from near n
  )
  select r.id, r.mi, r.recip, r.days, r.artists, 'ok'::text
  from ranked r
  order by r.recip desc, cardinality(r.days) desc, r.artists desc, r.mi asc nulls last, r.id
  limit greatest(1, least(coalesce(p_limit, 5), 20));

  get diagnostics n = row_count;
  insert into public.opening_supply as s (post_id, candidates, checked_at) values (p_post, n, now())
  on conflict on constraint opening_supply_pkey do update set candidates = excluded.candidates, checked_at = excluded.checked_at;
end;
$$;

-- 3) Who to alert when an opening opens or is renewed -------------------------------------------
-- A distance opening: within both radii, as before. A remote opening: anyone who plays the role,
-- nearest first (people without a location last). Same 3-a-week cap and 25-person limit.
create or replace function public.opening_alert_targets(p_post bigint, p_limit integer default 25)
returns table (profile_id uuid, miles integer)
language sql stable security definer set search_path = public as $$
  with post as (select * from public.board_posts where id = p_post and needed_role is not null and status = 'open' and expires_at > now()),
  here as (select l.lat, l.lng from post left join public.profile_locations l on l.profile_id = post.author_id),
  cand as (
    select p.id, p.radius_mi,
      case when here.lat is null or l.lat is null then null
        else 3958.8 * 2 * asin(sqrt(
          power(sin(radians(l.lat - here.lat) / 2), 2)
          + cos(radians(here.lat)) * cos(radians(l.lat)) * power(sin(radians(l.lng - here.lng) / 2), 2))) end as dist
    from post cross join here cross join public.profiles p
    left join public.profile_locations l on l.profile_id = p.id
    where p.onboarded_at is not null and p.last_active_at > now() - interval '60 days'
      and p.id <> post.author_id
      and p.instruments && coalesce(post.needed_instruments, array[post.needed_role])
      and not exists (select 1 from public.blocks b where (b.blocker_id = post.author_id and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = post.author_id))
      and not exists (select 1 from public.connections c where least(c.from_id, c.to_id) = least(post.author_id, p.id) and greatest(c.from_id, c.to_id) = greatest(post.author_id, p.id))
      and (select count(*) from public.notification_intents i where i.recipient_id = p.id and i.event_key like 'opening:%' and i.created_at > now() - interval '7 days') < 3
  )
  select c.id, case when c.dist is null then null else greatest(1, round(c.dist))::integer end
  from cand c, post
  where post.remote or (c.dist is not null and c.dist <= least(coalesce(post.radius_mi, 25), c.radius_mi))
  order by c.dist asc nulls last, c.id
  limit greatest(1, least(p_limit, 100));
$$;
revoke all on function public.opening_candidates(bigint, integer) from public, anon;
revoke all on function public.opening_alert_targets(bigint, integer) from public, anon, authenticated;
grant execute on function public.opening_candidates(bigint, integer) to authenticated;
grant execute on function public.opening_alert_targets(bigint, integer) to service_role;

-- 4) The shared link says it's remote ----------------------------------------------------------
create or replace function public.public_opening(p_id bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id,
    'title', p.title,
    'details', p.details,
    'kind', p.kind,
    'needed_role', p.needed_role,
    'offered_role', p.offered_role,
    'rehearsal_days', p.rehearsal_days,
    'event_date', p.event_date,
    -- Approximate area only: the neighborhood text, never coordinates or an address.
    'area', split_part(coalesce(p.neighborhood, a.neighborhood, ''), ',', 1),
    'remote', p.remote,
    'status', case when p.status = 'open' and p.expires_at <= now() then 'expired' else p.status end,
    'expires_at', p.expires_at,
    'author', jsonb_build_object('id', a.id, 'first_name', a.first_name, 'username', a.username, 'avatar_url', a.avatar_url,
      'instrument', coalesce(a.main_instrument, a.instruments[1])),
    'band', (select b.name from public.bands b where b.id = p.band_id),
    'clip', (select jsonb_build_object('id', c.id, 'provider', c.provider, 'url', c.url) from public.clips c
             where c.id = p.share_clip_id and c.profile_id = p.author_id)
  )
  from public.board_posts p
  join public.profiles a on a.id = p.author_id and a.onboarded_at is not null
  where p.id = p_id and p.shared_at is not null and p.needed_role is not null;
$$;
revoke all on function public.public_opening(bigint) from public;
grant execute on function public.public_opening(bigint) to anon, authenticated, service_role;
