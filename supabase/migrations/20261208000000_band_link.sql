-- One invite link for the whole band, with a bandmate's OK.
--
-- Until now a link invite worked once: a band of four needed three links. A shared band link can
-- be dropped in the band's group text and opened by everyone. Because a band's page comes with
-- its private chat (security review M10), opening the link does not join the band: it asks to
-- join, and any current member lets them in with one tap. A forwarded link gets a stranger no
-- further than a request the band can turn down.
--
-- - band_invites.shared marks a shared link. Personal invites (to a member, or a one-person
--   link) work exactly as before.
-- - band_join_requests holds who asked, one row per person per band.
-- - band_invite() also returns the band's photo and a few members, so the invite page can show
--   the band, plus the viewer's own request.
-- Safe to run twice.

alter table public.band_invites add column if not exists shared boolean not null default false;

create table if not exists public.band_join_requests (
  id bigint generated always as identity primary key,
  band_id bigint not null references public.bands (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  invite_id bigint references public.band_invites (id) on delete set null,
  role text check (role is null or char_length(role) <= 80),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  answered_by uuid references public.profiles (id) on delete set null,
  unique (band_id, profile_id)
);
create index if not exists band_join_requests_band_idx on public.band_join_requests (band_id) where status = 'pending';

-- Read and written only through the functions below.
alter table public.band_join_requests enable row level security;
revoke all on table public.band_join_requests from anon, authenticated;

-- The band's shared link, made from your project in it. Makes the project a band on first use,
-- like invite_to_band. Your recent link is reused, so tapping twice gives the same one.
create or replace function public.band_link(p_project bigint)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  proj public.projects;
  band bigint;
  tok text;
begin
  select * into proj from public.projects where id = p_project and profile_id = me;
  if proj.id is null then raise exception 'not your project'; end if;

  select band_id into band from public.band_members where project_id = p_project;
  if band is null then
    insert into public.bands (name, created_by) values (proj.name, me) returning id into band;
    insert into public.band_members (band_id, profile_id, project_id) values (band, me, p_project);
  end if;

  -- Links last 30 days; hand out one with at least two weeks left.
  select token into tok from public.band_invites
  where band_id = band and from_id = me and shared and status = 'pending' and created_at > now() - interval '14 days'
  order by created_at desc limit 1;
  if tok is not null then return tok; end if;

  if (select count(*) from public.band_invites where from_id = me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'too many invites today';
  end if;
  insert into public.band_invites (band_id, from_id, shared) values (band, me, true) returning token into tok;
  return tok;
end $$;
revoke all on function public.band_link(bigint) from public, anon;
grant execute on function public.band_link(bigint) to authenticated;

-- Put someone in the band: their own project for it (reused if they already added one under the
-- same name), then the membership. p_like is the project of the member who let them in: a past
-- member can only ever add a past member, never a current one (M10).
create or replace function public.band_add_member(p_band bigint, p_who uuid, p_role text, p_like public.projects)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  b public.bands;
  reuse public.projects;
  mine bigint;
begin
  select * into b from public.bands where id = p_band;
  select p.* into reuse from public.projects p
  where p.profile_id = p_who and lower(p.name) = lower(b.name)
    and not exists (select 1 from public.band_members bm where bm.project_id = p.id)
    and (p_like.end_year is null or p.end_year is not null)
  limit 1;
  mine := reuse.id;
  if mine is null then
    insert into public.projects (profile_id, name, role, start_year, end_year)
    values (p_who, b.name, nullif(left(trim(coalesce(p_role, '')), 80), ''),
            coalesce(p_like.start_year, extract(year from now())::smallint), p_like.end_year)
    returning id into mine;
  end if;
  insert into public.band_members (band_id, profile_id, project_id) values (b.id, p_who, mine);
  return mine;
end $$;
revoke all on function public.band_add_member(bigint, uuid, text, public.projects) from public, anon, authenticated;

-- Confirm your spot. A personal invite joins you right away and returns your project id. A shared
-- band link asks to join instead and returns 0: a bandmate lets you in with answer_band_request.
create or replace function public.accept_band_invite(p_token text, p_role text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  inv public.band_invites;
  b public.bands;
  theirs public.projects;
  mine bigint;
  asked public.band_join_requests;
begin
  if me is null then raise exception 'sign in first'; end if;
  select * into inv from public.band_invites where token = p_token for update;
  if inv.id is null or inv.status <> 'pending' or inv.created_at < now() - interval '30 days' then
    raise exception 'this link is no longer open';
  end if;
  if inv.to_id is not null and inv.to_id <> me then raise exception 'this invite is for someone else'; end if;
  if inv.from_id = me then raise exception 'that is your own invite'; end if;
  if public.is_blocked(me, inv.from_id) then raise exception 'not available'; end if;

  select * into b from public.bands where id = inv.band_id for update;
  if b.id is null then raise exception 'this link is no longer open'; end if;
  select bm.project_id into mine from public.band_members bm where bm.band_id = b.id and bm.profile_id = me;
  if mine is not null then
    -- Already in. A shared link stays open for the rest of the band.
    if not inv.shared then
      update public.band_invites set status = 'confirmed', to_id = me, answered_at = now() where id = inv.id;
    end if;
    return mine;
  end if;

  -- The inviter must still be in the band.
  select p.* into theirs from public.projects p join public.band_members bm on bm.project_id = p.id
  where bm.band_id = b.id and bm.profile_id = inv.from_id;
  if theirs.id is null then raise exception 'this link is no longer open'; end if;

  if inv.shared then
    select * into asked from public.band_join_requests where band_id = b.id and profile_id = me for update;
    if asked.status = 'declined' then raise exception 'not available'; end if;
    if asked.id is not null then
      update public.band_join_requests set role = coalesce(nullif(left(trim(coalesce(p_role, '')), 80), ''), role) where id = asked.id;
      return 0;
    end if;
    -- A leaked link can't flood the band: 20 people waiting at most.
    if (select count(*) from public.band_join_requests where band_id = b.id and status = 'pending') >= 20 then
      raise exception 'this link is no longer open';
    end if;
    insert into public.band_join_requests (band_id, profile_id, invite_id, role)
    values (b.id, me, inv.id, nullif(left(trim(coalesce(p_role, '')), 80), ''));
    return 0;
  end if;

  mine := public.band_add_member(b.id, me, p_role, theirs);
  update public.band_invites set status = 'confirmed', to_id = me, answered_at = now() where id = inv.id;
  -- A bandmate tag that brought someone new to Mixstro counts toward the inviter.
  update public.profiles set invited_by = inv.from_id, invite_source = 'tag'
  where id = me and invited_by is null and created_at > now() - interval '7 days';
  return mine;
end $$;
revoke all on function public.accept_band_invite(text, text) from public, anon;
grant execute on function public.accept_band_invite(text, text) to authenticated;

-- Let someone who asked into the band, or turn them down. Any member of the band can answer.
-- Returns the new member's project id, or null when turned down.
create or replace function public.answer_band_request(p_request bigint, p_ok boolean)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  req public.band_join_requests;
  ours public.projects;
  mine bigint;
  sender uuid;
begin
  if me is null then raise exception 'sign in first'; end if;
  select * into req from public.band_join_requests where id = p_request for update;
  if req.id is null then raise exception 'not found'; end if;
  select p.* into ours from public.projects p join public.band_members bm on bm.project_id = p.id
  where bm.band_id = req.band_id and bm.profile_id = me;
  if ours.id is null then raise exception 'not found'; end if;
  if req.status <> 'pending' then raise exception 'already answered'; end if;

  if not p_ok then
    update public.band_join_requests set status = 'declined', answered_at = now(), answered_by = me where id = req.id;
    return null;
  end if;
  if public.is_blocked(me, req.profile_id) then raise exception 'not available'; end if;

  perform 1 from public.bands where id = req.band_id for update;
  select bm.project_id into mine from public.band_members bm where bm.band_id = req.band_id and bm.profile_id = req.profile_id;
  if mine is null then
    mine := public.band_add_member(req.band_id, req.profile_id, req.role, ours);
  end if;
  update public.band_join_requests set status = 'approved', answered_at = now(), answered_by = me where id = req.id;
  select from_id into sender from public.band_invites where id = req.invite_id;
  update public.profiles set invited_by = coalesce(sender, me), invite_source = 'tag'
  where id = req.profile_id and invited_by is null and created_at > now() - interval '7 days';
  return mine;
end $$;
revoke all on function public.answer_band_request(bigint, boolean) from public, anon;
grant execute on function public.answer_band_request(bigint, boolean) to authenticated;

-- Who is waiting to join your band. Members only; anyone else gets an empty list.
create or replace function public.band_requests(p_band bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'username', p.username,
    'first_name', p.first_name,
    'avatar_url', p.avatar_url,
    'instrument', coalesce(p.main_instrument, p.instruments[1]),
    'role', r.role
  ) order by r.created_at), '[]'::jsonb)
  from public.band_join_requests r
  join public.profiles p on p.id = r.profile_id and p.onboarded_at is not null
  where r.band_id = p_band and r.status = 'pending'
    and exists (select 1 from public.band_members bm where bm.band_id = p_band and bm.profile_id = auth.uid())
    and not public.is_blocked(auth.uid(), r.profile_id);
$$;
revoke all on function public.band_requests(bigint) from public, anon;
grant execute on function public.band_requests(bigint) to authenticated;

-- What an invite link shows. Works signed out, so the link can bring people in. Now with the
-- band's photo and a few of its members (the same people its public page shows), whether the
-- link is a shared one, and where the viewer stands.
create or replace function public.band_invite(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'band', b.name,
    'band_id', b.id,
    'photo', b.photo_url,
    'status', case when i.status = 'pending' and i.created_at < now() - interval '30 days' then 'declined' else i.status end,
    'shared', i.shared,
    'for_someone_else', i.to_id is not null and i.to_id is distinct from auth.uid(),
    'from', jsonb_build_object('username', f.username, 'first_name', f.first_name, 'avatar_url', f.avatar_url),
    'start_year', p.start_year,
    'end_year', p.end_year,
    'members', (select count(*) from public.band_members m where m.band_id = b.id),
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object('first_name', x.first_name, 'avatar_url', x.avatar_url)), '[]'::jsonb)
      from (
        select mp.first_name, mp.avatar_url
        from public.band_members m join public.profiles mp on mp.id = m.profile_id and mp.onboarded_at is not null
        where m.band_id = b.id
        order by (m.profile_id = i.from_id) desc, m.joined_at
        limit 5
      ) x
    ),
    'member', auth.uid() is not null and exists (select 1 from public.band_members m where m.band_id = b.id and m.profile_id = auth.uid()),
    'request', (select r.status from public.band_join_requests r where r.band_id = b.id and r.profile_id = auth.uid())
  )
  from public.band_invites i
  join public.bands b on b.id = i.band_id
  join public.profiles f on f.id = i.from_id
  left join public.band_members fm on fm.band_id = b.id and fm.profile_id = i.from_id
  left join public.projects p on p.id = fm.project_id
  where i.token = p_token;
$$;
revoke all on function public.band_invite(text) from public;
grant execute on function public.band_invite(text) to anon, authenticated;
