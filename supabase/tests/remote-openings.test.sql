-- Remote openings: anyone who plays the role, anywhere; distance openings unchanged.
do $$
declare
  bass uuid := tests.musician('r_bass', '{Electric bass}', '{Tue}');
  near uuid := tests.musician('r_drum_near', '{Drum kit}', '{Tue}', 'East Austin, TX', 30.26, -97.72);
  far uuid := tests.musician('r_drum_far', '{Drum kit}', '{}', 'Brooklyn, NY', 40.68, -73.94);
  nowhere uuid := tests.musician('r_drum_nowhere', '{Drum kit}', '{}', null, null, null);
  homeless uuid := tests.musician('r_keys_nowhere', '{Piano}', '{}', null, null, null);
  local_post bigint;
  remote_post bigint;
  ids uuid[];
  r record;
begin
  perform tests.login(bass);
  insert into public.board_posts (author_id, kind, title, needed_role, needed_instruments, offered_role, radius_mi)
  values (bass, 'band_seeking', 'Local drummer', 'Drums', '{Drum kit}', 'Bass', 15) returning id into local_post;
  insert into public.board_posts (author_id, kind, title, needed_role, needed_instruments, offered_role, remote, neighborhood)
  values (bass, 'session', 'Remote drum tracks', 'Drums', '{Drum kit}', 'Bass', true, 'South Austin, TX') returning id into remote_post;

  select array_agg(profile_id) into ids from public.opening_candidates(local_post);
  perform tests.ok(ids = array[near], 'a distance opening still only reaches people within its radius');

  select array_agg(profile_id order by ord) into ids from (select profile_id, row_number() over () ord from public.opening_candidates(remote_post)) x;
  perform tests.ok(ids = array[near, far, nowhere], 'a remote opening reaches drummers anywhere, nearest first, unknown location last');
  select * into r from public.opening_candidates(remote_post) where profile_id = nowhere;
  perform tests.ok(r.miles is null and r.state = 'ok', 'no made-up distance for someone without a location');

  -- A poster with no saved location can still use a remote opening.
  perform tests.login(homeless);
  insert into public.board_posts (author_id, kind, title, needed_role, needed_instruments, remote)
  values (homeless, 'collab', 'Remote drummer for demos', 'Drums', '{Drum kit}', true) returning id into remote_post;
  perform tests.ok(tests.rows(format('select 1 from public.opening_candidates(%s) where state = %L', remote_post, 'ok')) = 3, 'remote works without the poster''s location');
  insert into public.board_posts (author_id, kind, title, needed_role, needed_instruments) values (homeless, 'band_seeking', 'Local drummer', 'Drums', '{Drum kit}') returning id into local_post;
  perform tests.ok((select state from public.opening_candidates(local_post) limit 1) = 'no_location', 'a distance opening without a location still says so');

  reset role;
  perform tests.service();
  perform public.queue_opening_alerts();
  reset role;
  perform tests.ok(exists (select 1 from public.notification_intents where recipient_id = far and payload->>'post_id' = remote_post::text), 'a far-away drummer is alerted about a remote opening');
  perform tests.ok(not exists (select 1 from public.notification_intents i join public.board_posts p on p.id = (i.payload->>'post_id')::bigint
    where i.recipient_id = far and not p.remote), 'but not about a distance one');

  perform tests.login(homeless);
  update public.board_posts set shared_at = now() where id = remote_post;
  perform tests.anon();
  perform tests.ok((public.public_opening(remote_post)->>'remote')::boolean, 'the shared link says it is remote');
end $$;
