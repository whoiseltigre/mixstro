-- Links to your other pages (Instagram, Spotify, YouTube...) and a starting price for paid work,
-- shown on your profile (Vampr comparison, Dec 2026). Both optional. Safe to run twice.

alter table public.profiles add column if not exists links text[] not null default '{}';
alter table public.profiles add column if not exists rate text;

-- Check constraints can't hold a subquery, so the per-link check lives in a small function.
create or replace function public.profile_links_ok(p_links text[])
returns boolean language sql immutable set search_path = public as $$
  select cardinality(p_links) <= 6
    and coalesce((select bool_and(char_length(l) <= 300 and l ~ '^https://[^[:space:]]+$') from unnest(p_links) l), true);
$$;

revoke all on function public.profile_links_ok(text[]) from public, anon;
grant execute on function public.profile_links_ok(text[]) to authenticated, service_role;

alter table public.profiles drop constraint if exists profiles_links_ok;
alter table public.profiles add constraint profiles_links_ok check (public.profile_links_ok(links)) not valid;

alter table public.profiles drop constraint if exists profiles_rate_length;
alter table public.profiles add constraint profiles_rate_length check (rate is null or char_length(rate) <= 40) not valid;

-- Same as 20261211000000_profile_bio.sql, plus 'links' and 'rate'.
create or replace function public.public_profile(p_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id,
    'username', p.username,
    'first_name', p.first_name,
    'avatar_url', p.avatar_url,
    'instruments', p.instruments,
    'main_instrument', p.main_instrument,
    'genres', p.genres,
    'goals', p.goals,
    'neighborhood', p.neighborhood,
    'bio', p.bio,
    'links', p.links,
    'rate', p.rate,
    'verified', p.verified_at is not null,
    'open_to', p.open_to,
    'highlights', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'kind', h.kind, 'title', h.title, 'detail', h.detail, 'year', h.year, 'url', h.url) order by h.rank, h.year desc nulls last)
      from public.highlights h where h.profile_id = p.id
    ), '[]'::jsonb),
    'influences', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.artist_id, 'name', i.artist_name, 'image', i.image_url) order by i.rank)
      from (select * from public.influences where profile_id = p.id order by rank limit 8) i
    ), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pr.id, 'name', pr.name, 'role', pr.role, 'start_year', pr.start_year, 'end_year', pr.end_year,
        'created_at', pr.created_at,
        'project_tracks', coalesce((
          select jsonb_agg(jsonb_build_object('id', t.id, 'provider', t.provider, 'url', t.url, 'title', t.title, 'thumb_url', t.thumb_url, 'rank', t.rank) order by t.rank)
          from public.project_tracks t where t.project_id = pr.id
        ), '[]'::jsonb)
      ))
      from public.projects pr where pr.profile_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.username = lower(p_username)
    and p.onboarded_at is not null
    and p.public_page
    and (auth.uid() is null or not public.is_blocked(auth.uid(), p.id));
$$;

revoke all on function public.public_profile(text) from public;
grant execute on function public.public_profile(text) to anon, authenticated;
