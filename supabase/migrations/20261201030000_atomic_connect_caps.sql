-- Security review M08: the Connect caps (5 waiting, 5 or 10 a day) read the sender's totals and
-- then wrote, with nothing shared between requests to different people. Parallel requests could
-- all pass the check. Now each sender's requests take a per-sender lock before counting, and the
-- check is volatile so it counts with a fresh snapshot after the lock. Same rules otherwise
-- (copied from 20261126000000_core_loop.sql). Safe to run twice.

create or replace function public.connection_request_ok(p_from uuid, p_to uuid, p_note text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  waiting integer;
  today integer;
  newbie boolean;
begin
  if p_from is null then raise exception 'sign in first'; end if;
  -- One sender's Connects are counted one at a time, so parallel requests to different people
  -- can't all read the same totals and overshoot the caps. Released at the end of the transaction.
  -- (request_connection takes its pair lock first; this is always the last lock taken.)
  perform pg_advisory_xact_lock(hashtextextended('connect-sender:' || p_from::text, 0));
  if p_to is null or p_to = p_from
     or not exists (select 1 from public.profiles where id = p_to and onboarded_at is not null)
     or public.is_blocked(p_from, p_to) then
    raise exception 'not available';
  end if;
  -- They only take Connects from verified musicians.
  if exists (select 1 from public.profiles where id = p_to and connect_verified_only)
     and not exists (select 1 from public.profiles where id = p_from and verified_at is not null) then
    raise exception 'verified only';
  end if;
  -- At most 5 of your Connects waiting for an answer at once (they expire after 7 days).
  select count(*) into waiting from public.connections
    where from_id = p_from and to_id <> p_to and status = 'pending' and created_at > now() - interval '7 days';
  if waiting >= 5 then raise exception 'too many waiting'; end if;
  -- A daily cap: 10, or 5 in your first week.
  select coalesce(onboarded_at, created_at) > now() - interval '7 days' into newbie from public.profiles where id = p_from;
  select count(*) into today from public.connections
    where from_id = p_from and to_id <> p_to and status <> 'passed' and created_at > now() - interval '24 hours';
  if today >= (case when coalesce(newbie, true) then 5 else 10 end) then raise exception 'daily limit'; end if;
  -- Answering someone's Board post is its own introduction.
  if exists (
    select 1 from public.board_replies r join public.board_posts p on p.id = r.post_id
    where r.from_id = p_from and p.author_id = p_to
  ) then return; end if;
  if p_note is null or char_length(p_note) < 2 then raise exception 'add a note'; end if;
  if not exists (select 1 from public.clips where profile_id = p_from and kind = 'clip')
     and not exists (select 1 from public.project_tracks where profile_id = p_from) then
    raise exception 'add a song';
  end if;
end;
$$;

revoke all on function public.connection_request_ok(uuid, uuid, text) from public, anon;
grant execute on function public.connection_request_ok(uuid, uuid, text) to authenticated;
