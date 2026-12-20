-- Dating-app polish (Dec 2026, compared against Hinge, Bumble and Tinder). Safe to run twice.
-- 1. Prompts on profiles: up to 3 short answers ("The song I could play forever…").
-- 2. Pause my profile: paused musicians drop out of Today and search, chats stay.
-- 3. Connect on one thing: the prompt or song a Connect was about, quoted above the note and
--    above the first chat message.
-- 4. "Seen": when each person last read the chat.

-- 1. Prompts --------------------------------------------------------------------------------
alter table public.profiles add column if not exists prompts jsonb not null default '[]'::jsonb;

-- Check constraints can't hold a subquery, so the per-answer check lives in a small function.
create or replace function public.profile_prompts_ok(p jsonb)
returns boolean language sql immutable set search_path = public as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 3
    and coalesce((
      -- coalesce: a missing q or a makes the test null, and bool_and skips nulls.
      select bool_and(coalesce(
        jsonb_typeof(e) = 'object'
        and jsonb_typeof(e->'q') = 'string' and char_length(e->>'q') between 1 and 80
        and jsonb_typeof(e->'a') = 'string' and char_length(e->>'a') between 1 and 160, false))
      from jsonb_array_elements(p) e), true);
$$;
revoke all on function public.profile_prompts_ok(jsonb) from public, anon;
grant execute on function public.profile_prompts_ok(jsonb) to authenticated, service_role;

alter table public.profiles drop constraint if exists profiles_prompts_ok;
alter table public.profiles add constraint profiles_prompts_ok check (public.profile_prompts_ok(prompts)) not valid;

-- 2. Pause ----------------------------------------------------------------------------------
alter table public.profiles add column if not exists paused_at timestamptz;

-- Rebuilt so it carries the newer columns (bio, links, rate, prompts) and leaves paused
-- musicians out. Same rules as 20261201000000_isolate_legacy_birthdays.sql otherwise.
drop view if exists public.discoverable_profiles;
create view public.discoverable_profiles with (security_invoker = true) as
  select * from public.profiles
  where onboarded_at is not null and last_active_at > now() - interval '30 days' and paused_at is null;
grant select on public.discoverable_profiles to authenticated, service_role;

-- Public share page: same as 20261220000000_public_profile_clips.sql, plus 'prompts'.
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
    'prompts', p.prompts,
    'clips', coalesce((
      select jsonb_agg(c.url order by c.id)
      from (select id, url from public.clips where profile_id = p.id and kind = 'clip' order by id limit 12) c
    ), '[]'::jsonb),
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

-- 3 + 4. Connect on one thing, and Seen ---------------------------------------------------
alter table public.connections add column if not exists about text
  check (about is null or char_length(about) between 1 and 200);
alter table public.messages add column if not exists about text
  check (about is null or char_length(about) between 1 and 200);
alter table public.connections add column if not exists from_read_at timestamptz;
alter table public.connections add column if not exists to_read_at timestamptz;

-- Same guard as 20261120010000_safety_remediation.sql, plus: a new request starts with no
-- 'about' and nothing read, and none of those can be changed by a direct write (only by the
-- two functions below).
create or replace function public.connections_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if me is null or new.from_id is distinct from me then raise exception 'you can only ask for yourself'; end if;
    if new.status not in ('pending', 'passed') then raise exception 'a new connection starts as a request'; end if;
    new.created_at := now();
    new.accepted_at := null;
    new.about := null;
    new.from_read_at := null;
    new.to_read_at := null;
    if new.status = 'passed' then
      new.note := null;
    else
      new.note := nullif(left(regexp_replace(trim(coalesce(new.note, '')), '\s+', ' ', 'g'), 280), '');
      perform public.connection_request_ok(me, new.to_id, new.note);
    end if;
    return new;
  end if;
  -- UPDATE: only the person asked can answer, only once, and only the answer changes.
  if new.id <> old.id or new.from_id <> old.from_id or new.to_id <> old.to_id
     or new.note is distinct from old.note or new.created_at <> old.created_at
     or new.about is distinct from old.about
     or new.from_read_at is distinct from old.from_read_at or new.to_read_at is distinct from old.to_read_at then
    raise exception 'only the answer can change';
  end if;
  if new.status = old.status then return new; end if;
  if me is null or old.to_id <> me then raise exception 'only the person asked can answer'; end if;
  if old.status <> 'pending' or new.status not in ('accepted', 'declined') then raise exception 'that request is not open'; end if;
  if new.status = 'accepted' and public.is_blocked(old.from_id, old.to_id) then raise exception 'not available'; end if;
  return new;
end;
$$;
revoke all on function public.connections_guard() from public, anon, authenticated;

-- What the Connect was about, set by the sender right after sending, only while it's open.
create or replace function public.set_connect_about(p_connection bigint, p_about text)
returns void language plpgsql security definer set search_path = public as $$
declare
  txt text := nullif(left(regexp_replace(trim(coalesce(p_about, '')), '\s+', ' ', 'g'), 200), '');
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  update public.connections set about = txt
    where id = p_connection and from_id = auth.uid() and status = 'pending';
end;
$$;
revoke all on function public.set_connect_about(bigint, text) from public, anon;
grant execute on function public.set_connect_about(bigint, text) to authenticated;

-- Same as 20261111110000_connect_notes.sql, now carrying 'about' onto the first message.
create or replace function public.connection_note_to_chat()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' and new.note is not null
     and not exists (select 1 from public.messages m where m.connection_id = new.id) then
    insert into public.messages (connection_id, sender_id, body, created_at, about)
    values (new.id, new.from_id, new.note, new.created_at, new.about);
  end if;
  return new;
end;
$$;

-- Opening a chat marks it read for you.
create or replace function public.mark_chat_read(p_connection bigint)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  update public.connections set
    from_read_at = case when from_id = me then now() else from_read_at end,
    to_read_at = case when to_id = me then now() else to_read_at end
    where id = p_connection and status = 'accepted' and me in (from_id, to_id);
end;
$$;
revoke all on function public.mark_chat_read(bigint) from public, anon;
grant execute on function public.mark_chat_read(bigint) to authenticated;
