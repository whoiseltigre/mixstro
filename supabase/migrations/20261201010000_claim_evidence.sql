-- Security review M06: a claim approval wasn't tied to the evidence the reviewer looked at.
-- The claimant could change their seat or proof link while the reviewer had the queue open,
-- and the RPC approved with no proof at all.
--
-- - Every change to a pending claim's seat or proof bumps band_claims.revision.
-- - decide_claim takes the revision the reviewer saw (p_revision) and refuses if it moved.
-- - Approving needs a proof link, except a current member approving a bandmate's seat on a
--   band that is already claimed (they know their bandmates; that path never needed proof).
-- - A whole-band claim can't be approved once someone else has claimed the band.
-- - The approved revision is recorded (decided_revision).
-- Needs 20261127000000_claim_pilot.sql first. Old callers without p_revision still work. Safe to run twice.

alter table public.band_claims add column if not exists revision integer not null default 0;
alter table public.band_claims add column if not exists decided_revision integer;

create or replace function public.band_claims_bump_revision()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.seat_id is distinct from old.seat_id or new.proof_url is distinct from old.proof_url then
    new.revision := old.revision + 1;
  end if;
  return new;
end $$;
revoke all on function public.band_claims_bump_revision() from public, anon, authenticated;

drop trigger if exists band_claims_revision on public.band_claims;
create trigger band_claims_revision before update of seat_id, proof_url on public.band_claims
  for each row execute function public.band_claims_bump_revision();

drop function if exists public.decide_claim(bigint, boolean);
create or replace function public.decide_claim(p_claim bigint, p_approve boolean, p_revision integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.band_claims;
  b public.bands;
  seat public.band_seats;
  proj bigint;
  yr smallint;
  by_member boolean;
begin
  select * into c from public.band_claims where id = p_claim and status = 'pending' for update;
  if c.id is null then raise exception 'no open claim'; end if;
  select * into b from public.bands where id = c.band_id for update;
  by_member := b.claim_state = 'claimed' and c.seat_id is not null and public.is_band_member(b.id, me);
  if not (public.can_view_pulse() or by_member) then
    raise exception 'not allowed';
  end if;

  if not p_approve then
    update public.band_claims set status = 'rejected', decided_at = now(), decided_by = me where id = c.id;
    return;
  end if;

  if p_revision is not null and p_revision <> c.revision then
    raise exception 'claim changed, reload and check again';
  end if;
  if c.proof_url is null and not by_member then
    raise exception 'no proof link yet';
  end if;
  if c.seat_id is null and b.claim_state = 'claimed' then
    raise exception 'band already claimed';
  end if;

  if c.seat_id is not null then
    select * into seat from public.band_seats where id = c.seat_id and band_id = b.id for update;
    if seat.id is null then raise exception 'that spot is gone'; end if;
    if seat.claimed_by is not null and seat.claimed_by <> c.claimant then raise exception 'that spot is taken'; end if;
  end if;

  if not exists (select 1 from public.band_members where band_id = b.id and profile_id = c.claimant) then
    yr := least(greatest(coalesce(nullif(b.source_ref ->> 'first_year', '')::smallint, extract(year from now())::smallint), 1950::smallint), extract(year from now())::smallint);
    insert into public.projects (profile_id, name, role, start_year)
    values (c.claimant, b.name, seat.role, yr)
    returning id into proj;
    insert into public.band_members (band_id, profile_id, project_id) values (b.id, c.claimant, proj);
  end if;

  if seat.id is not null then
    update public.band_seats set claimed_by = c.claimant, claimed_at = now() where id = seat.id;
  end if;
  update public.bands set claim_state = 'claimed', created_by = coalesce(created_by, c.claimant), updated_at = now() where id = b.id;
  update public.band_claims set status = 'approved', decided_at = now(), decided_by = me, decided_revision = c.revision where id = c.id;
end $$;
revoke all on function public.decide_claim(bigint, boolean, integer) from public, anon;
grant execute on function public.decide_claim(bigint, boolean, integer) to authenticated;

-- Same queue as 20261127000000, plus each claim's revision.
create or replace function public.claim_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_view_pulse() then return null; end if;
  return jsonb_build_object(
    'claims', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'band_id', b.id, 'band', b.name, 'state', b.claim_state,
        'instagram_url', b.instagram_url, 'website_url', b.website_url,
        'seat', s.name, 'role', s.role, 'code', c.code, 'proof_url', c.proof_url, 'revision', c.revision, 'created_at', c.created_at,
        'username', p.username, 'first_name', p.first_name
      ) order by c.created_at)
      from public.band_claims c
      join public.bands b on b.id = c.band_id
      join public.profiles p on p.id = c.claimant
      left join public.band_seats s on s.id = c.seat_id
      where c.status = 'pending'
    ), '[]'::jsonb),
    'removals', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'band_id', r.band_id, 'band', r.band_name, 'contact', r.contact, 'reason', r.reason, 'created_at', r.created_at) order by r.created_at)
      from public.band_removals r where r.done_at is null
    ), '[]'::jsonb),
    'unclaimed', (select count(*) from public.bands where claim_state = 'unclaimed'),
    'claimed_from_pilot', (select count(*) from public.bands where claim_state = 'claimed' and source is not null)
  );
end $$;
