-- Security review M10: a band invite could outlive the person who sent it. Someone who left the
-- band (their band_members row is gone) still had a working pending link, and accepting it made
-- the new person a current member, with the private band chat, using a this-year start and no
-- end year.
--
-- - Accepting needs the inviter to still be in the band. If the inviter's own spot has ended
--   (a past band on their journey), the new person joins as a past member too, never current.
-- - Pending invites expire after 30 days.
-- - Leaving a band withdraws your pending invites to it.
-- Invites for past bands keep working as before: tagging old bandmates on your journey is the
-- point of them. Safe to run twice.

create or replace function public.accept_band_invite(p_token text, p_role text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  inv public.band_invites;
  b public.bands;
  theirs public.projects;
  reuse public.projects;
  mine bigint;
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
    update public.band_invites set status = 'confirmed', to_id = me, answered_at = now() where id = inv.id;
    return mine;
  end if;

  -- The inviter must still be in the band.
  select p.* into theirs from public.projects p join public.band_members bm on bm.project_id = p.id
  where bm.band_id = b.id and bm.profile_id = inv.from_id;
  if theirs.id is null then raise exception 'this link is no longer open'; end if;

  -- Reuse a project you already added under the same name, if it isn't in another band. A past
  -- member's invite can't make anyone a current member, so then only an ended project is reused.
  select p.* into reuse from public.projects p
  where p.profile_id = me and lower(p.name) = lower(b.name)
    and not exists (select 1 from public.band_members bm where bm.project_id = p.id)
    and (theirs.end_year is null or p.end_year is not null)
  limit 1;
  mine := reuse.id;
  if mine is null then
    insert into public.projects (profile_id, name, role, start_year, end_year)
    values (me, b.name, nullif(left(trim(coalesce(p_role, '')), 80), ''),
            coalesce(theirs.start_year, extract(year from now())::smallint), theirs.end_year)
    returning id into mine;
  end if;

  insert into public.band_members (band_id, profile_id, project_id) values (b.id, me, mine);
  update public.band_invites set status = 'confirmed', to_id = me, answered_at = now() where id = inv.id;
  -- A bandmate tag that brought someone new to Mixstro counts toward the inviter.
  update public.profiles set invited_by = inv.from_id, invite_source = 'tag'
  where id = me and invited_by is null and created_at > now() - interval '7 days';
  return mine;
end $$;
revoke all on function public.accept_band_invite(text, text) from public, anon;
grant execute on function public.accept_band_invite(text, text) to authenticated;

-- Leaving a band (or deleting the project in it) withdraws your pending invites to that band.
create or replace function public.band_members_withdraw_invites()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.band_invites where band_id = old.band_id and from_id = old.profile_id and status = 'pending';
  return old;
end $$;
revoke all on function public.band_members_withdraw_invites() from public, anon, authenticated;

drop trigger if exists band_members_withdraw_invites on public.band_members;
create trigger band_members_withdraw_invites after delete on public.band_members
  for each row execute function public.band_members_withdraw_invites();

-- Already-orphaned pending invites (inviter no longer in the band) are withdrawn now.
delete from public.band_invites i
where i.status = 'pending'
  and not exists (select 1 from public.band_members bm where bm.band_id = i.band_id and bm.profile_id = i.from_id);
