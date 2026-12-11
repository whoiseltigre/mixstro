-- One shared band link, with a bandmate's OK (20261208000000).
do $$
declare
  ann uuid := tests.musician('t_bl_ann');
  bo uuid := tests.musician('t_bl_bo');
  cy uuid := tests.musician('t_bl_cy');
  dee uuid := tests.musician('t_bl_dee');
  eve uuid := tests.musician('t_bl_eve');
  proj bigint; band bigint; tok text; tok2 text; one text; res bigint; req bigint; info jsonb;
begin
  insert into public.projects (profile_id, name, start_year) values (ann, 'Link Test Band', 2021) returning id into proj;
  perform tests.login(ann);
  tok := public.band_link(proj);
  tok2 := public.band_link(proj);
  perform tests.ok(tok = tok2, 'asking twice gives the same link');
  reset role;
  select band_id into band from public.band_members where project_id = proj;

  -- Signed out, the link shows the band and who is in it.
  perform tests.anon();
  info := public.band_invite(tok);
  perform tests.ok((info->>'shared')::boolean and info->>'band' = 'Link Test Band', 'link shows the band signed out');
  perform tests.ok(jsonb_array_length(info->'people') = 1 and info->'people'->0->>'first_name' = initcap('t_bl_ann'), 'link shows its members');
  perform tests.denied('select public.band_requests(' || band || ')', 'signed-out visitors cannot list requests');
  perform tests.denied('select 1 from public.band_join_requests', 'signed-out visitors cannot read requests');

  -- Opening the link asks to join. It does not join, and it does not use the link up.
  perform tests.login(bo);
  res := public.accept_band_invite(tok, 'Bass');
  perform tests.ok(res = 0, 'a shared link returns 0: asked, not joined');
  perform tests.ok(public.band_invite(tok)->>'request' = 'pending', 'the asker sees their own request');
  perform tests.denied('select 1 from public.band_join_requests', 'members cannot read the requests table directly');
  perform tests.ok(public.band_requests(band) = '[]'::jsonb, 'someone waiting cannot see who else is waiting');
  reset role;
  perform tests.ok(not exists (select 1 from public.band_members where band_id = band and profile_id = bo), 'no membership before a bandmate says yes');
  perform tests.ok(not public.is_band_member(band, bo), 'so no band chat either');
  perform tests.ok((select status from public.band_invites where token = tok) = 'pending', 'the link stays open for the rest of the band');

  perform tests.login(cy);
  perform tests.ok(public.accept_band_invite(tok) = 0, 'a second person can use the same link');
  perform tests.login(bo);
  perform tests.ok(public.accept_band_invite(tok, 'Bass and keys') = 0, 'asking again keeps one request');
  reset role;
  perform tests.ok((select count(*) from public.band_join_requests where band_id = band) = 2, 'one request per person');

  -- Only someone in the band can answer.
  select id into req from public.band_join_requests where band_id = band and profile_id = bo;
  perform tests.login(dee);
  perform tests.denied('select public.answer_band_request(' || req || ', true)', 'an outsider cannot let anyone in', 'not found');
  perform tests.login(bo);
  perform tests.denied('select public.answer_band_request(' || req || ', true)', 'you cannot let yourself in', 'not found');

  perform tests.login(ann);
  perform tests.ok(jsonb_array_length(public.band_requests(band)) = 2, 'a member sees who is waiting');
  res := public.answer_band_request(req, true);
  reset role;
  perform tests.ok(public.is_band_member(band, bo), 'a bandmate''s OK makes them a current member');
  perform tests.ok((select role from public.projects where id = res) = 'Bass and keys' and (select start_year from public.projects where id = res) = 2021, 'they get the band on their own profile');
  perform tests.login(ann);
  perform tests.denied('select public.answer_band_request(' || req || ', true)', 'a request is answered once', 'already answered');

  -- The new member can answer too. Turned down means out, and asking again does not reopen it.
  reset role;
  select id into req from public.band_join_requests where band_id = band and profile_id = cy;
  perform tests.login(bo);
  perform tests.ok(public.answer_band_request(req, false) is null, 'any member can turn a request down');
  reset role;
  perform tests.ok(not exists (select 1 from public.band_members where band_id = band and profile_id = cy), 'turned down is not in the band');
  perform tests.login(cy);
  perform tests.denied('select public.accept_band_invite(''' || tok || ''')', 'someone turned down cannot ask again', 'not available');

  -- A member who opens the link is told so, and the link survives.
  perform tests.login(bo);
  perform tests.ok(public.accept_band_invite(tok) > 0 and (public.band_invite(tok)->>'member')::boolean, 'a member opening the link changes nothing');
  reset role;
  perform tests.ok((select status from public.band_invites where token = tok) = 'pending', 'the link is still open after a member opens it');

  -- A one-person invite still joins right away and is used up.
  perform tests.login(ann);
  one := public.invite_to_band(proj, null);
  perform tests.login(dee);
  perform tests.ok(public.accept_band_invite(one, 'Drums') > 0, 'a personal link still joins at once');
  reset role;
  perform tests.ok(public.is_band_member(band, dee) and (select status from public.band_invites where token = one) = 'confirmed', 'and is used up');

  -- When the person who made the link leaves, the link stops working.
  delete from public.band_members where band_id = band and profile_id = ann;
  perform tests.login(eve);
  perform tests.denied('select public.accept_band_invite(''' || tok || ''')', 'the link dies when its sender leaves the band', 'no longer open');

  -- A link older than 30 days is closed.
  reset role;
  insert into public.band_invites (band_id, from_id, shared, token, created_at) values (band, bo, true, 'old-shared-token', now() - interval '31 days');
  perform tests.login(eve);
  perform tests.denied('select public.accept_band_invite(''old-shared-token'')', 'an expired shared link is refused', 'no longer open');
end $$;
