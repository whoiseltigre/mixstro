-- Band invites need the inviter still in the band (20261201020000, security review M10).
do $$
declare
  ann uuid := tests.musician('t_bi_ann');
  bo uuid := tests.musician('t_bi_bo');
  cy uuid := tests.musician('t_bi_cy');
  dee uuid := tests.musician('t_bi_dee');
  proj bigint; band bigint; tok text; tok2 text; tok3 text; mine bigint; pproj bigint;
begin
  insert into public.projects (profile_id, name, start_year) values (ann, 'Invite Test Band', 2020) returning id into proj;
  perform tests.login(ann);
  tok := public.invite_to_band(proj, cy);
  tok2 := public.invite_to_band(proj, null);
  reset role;
  select band_id into band from public.band_members where project_id = proj;

  -- Ann leaves: her pending invites go with her, and the link no longer works.
  delete from public.band_members where project_id = proj;
  perform tests.ok(not exists (select 1 from public.band_invites where band_id = band and status = 'pending'), 'leaving withdraws pending invites');
  insert into public.band_invites (band_id, from_id, to_id, token) values (band, ann, cy, 'orphan-token');
  perform tests.login(cy);
  perform tests.denied('select public.accept_band_invite(''orphan-token'')', 'invite from someone no longer in the band is refused', 'no longer open');
  reset role;
  perform tests.ok(not public.is_band_member(band, cy), 'no current member from a stale invite');

  -- Expired invites are refused.
  insert into public.band_members (band_id, profile_id, project_id) values (band, ann, proj);
  insert into public.band_invites (band_id, from_id, to_id, token, created_at) values (band, ann, cy, 'old-token', now() - interval '31 days');
  perform tests.login(cy);
  perform tests.denied('select public.accept_band_invite(''old-token'')', 'expired invite is refused', 'no longer open');

  -- A past member's invite adds a past member, never a current one.
  reset role;
  insert into public.projects (profile_id, name, start_year, end_year) values (bo, 'Old Band Test', 2010, 2014) returning id into pproj;
  perform tests.login(bo);
  tok3 := public.invite_to_band(pproj, dee);
  reset role;
  insert into public.projects (profile_id, name, start_year) values (dee, 'Old Band Test', 2012);  -- Dee's own, still open
  perform tests.login(dee);
  mine := public.accept_band_invite(tok3);
  reset role;
  perform tests.ok((select end_year from public.projects where id = mine) = 2014, 'joins a past band as a past member');
  perform tests.ok(not public.is_band_member((select band_id from public.band_members where project_id = pproj), dee), 'not a current member of the past band');

  -- A current member's valid invite still works.
  perform tests.login(ann);
  tok := public.invite_to_band(proj, cy);
  perform tests.login(cy);
  perform public.accept_band_invite(tok);
  perform tests.ok(public.is_band_member(band, cy), 'valid invite from a current member works');
end $$;
