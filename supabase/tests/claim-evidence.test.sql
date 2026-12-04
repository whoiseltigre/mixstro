-- Claim approvals are tied to what the reviewer saw (20261201010000, security review M06).
do $$
declare
  admin uuid := tests.musician('t_ce_admin');
  amy uuid := tests.musician('t_ce_amy');
  ben uuid := tests.musician('t_ce_ben');
  band bigint; s1 bigint; s2 bigint; c jsonb; rev int; cb jsonb;
begin
  insert into public.pulse_viewers (profile_id) values (admin);
  insert into public.bands (name, claim_state, source) values ('Evidence Test', 'unclaimed', 'musicbrainz') returning id into band;
  insert into public.band_seats (band_id, name, role, rank) values (band, 'Amy', 'drums', 0) returning id into s1;
  insert into public.band_seats (band_id, name, role, rank) values (band, 'Ben', 'bass', 1) returning id into s2;

  perform tests.login(amy);
  c := public.start_claim(band, s1);

  -- No proof yet: Pulse can't approve, even straight through the RPC.
  perform tests.login(admin);
  perform tests.denied(format('select public.decide_claim(%s, true)', (c ->> 'id')::bigint), 'approval needs a proof link', 'no proof');

  perform tests.login(amy);
  perform public.submit_claim_proof((c ->> 'id')::bigint, 'https://www.instagram.com/p/one/');
  perform tests.login(admin);
  select (x ->> 'revision')::int into rev from jsonb_array_elements(public.claim_queue() -> 'claims') x where (x ->> 'id')::bigint = (c ->> 'id')::bigint;
  perform tests.ok(rev is not null, 'queue shows the revision');

  -- Amy swaps the proof while the reviewer looks: the old revision is refused.
  perform tests.login(amy);
  perform public.submit_claim_proof((c ->> 'id')::bigint, 'https://example.test/not-the-band');
  perform tests.login(admin);
  perform tests.denied(format('select public.decide_claim(%s, true, %s)', (c ->> 'id')::bigint, rev), 'stale revision is refused', 'claim changed');
  reset role;
  perform tests.ok(not public.is_band_member(band, amy), 'no member from stale evidence');

  -- Switching seats also moves the revision.
  perform tests.login(amy);
  perform public.start_claim(band, s2);
  reset role;
  perform tests.ok((select revision from public.band_claims where id = (c ->> 'id')::bigint) = rev + 2, 'seat change bumps the revision');

  -- The current revision is approved, and recorded.
  perform tests.login(admin);
  perform public.decide_claim((c ->> 'id')::bigint, true, rev + 2);
  reset role;
  perform tests.ok(public.is_band_member(band, amy), 'approved on the current revision');
  perform tests.ok((select decided_revision from public.band_claims where id = (c ->> 'id')::bigint) = rev + 2, 'approved revision recorded');

  -- A whole-band claim can't be approved once the band is claimed.
  perform tests.login(ben);
  perform tests.denied(format('select public.start_claim(%s)', band), 'claimed band needs a seat', 'pick your name');
  reset role;
  insert into public.band_claims (band_id, claimant, code, proof_url) values (band, ben, 'MIX-TEST01', 'https://x.test/p') returning to_jsonb(band_claims.*) into cb;
  perform tests.login(admin);
  perform tests.denied(format('select public.decide_claim(%s, true)', (cb ->> 'id')::bigint), 'whole-band claim on a claimed band is refused', 'already claimed');
end $$;
