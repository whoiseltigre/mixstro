-- Own location moves are limited (20261201060000, security review M04).
do $$
declare
  me uuid := tests.musician('t_ll_me', p_lat => null);
  other uuid := tests.musician('t_ll_other');
  i int;
begin
  perform tests.login(me);
  insert into public.profile_locations (profile_id, lat, lng, place) values (me, 30.00, -97.00, 'Here');
  update public.profile_locations set place = 'Here again' where profile_id = me;  -- same point: free
  for i in 1..3 loop
    update public.profile_locations set lat = 30.00 + i * 0.1 where profile_id = me;
  end loop;
  perform tests.ok(true, 'three moves in a day are fine');
  perform tests.denied('update public.profile_locations set lat = 31.5 where profile_id = auth.uid()', 'a fourth move in a day is refused', 'limited');
  perform tests.denied('delete from public.profile_locations where profile_id = auth.uid()', 'members cannot delete their point to reset the count');
  perform tests.ok(tests.rows('select 1 from public.profile_locations') = 1, 'members still read only their own point');
  perform tests.ok(tests.rows(format('select 1 from public.distances_from_me(array[%L]::uuid[])', other)) = 1, 'distances still work');

  -- A day later the count starts over.
  reset role;
  update public.profile_locations set moves_since = now() - interval '25 hours' where profile_id = me;
  perform tests.login(me);
  update public.profile_locations set lat = 31.5 where profile_id = me;
  perform tests.ok((select moves from public.profile_locations where profile_id = me) = 1, 'count resets after 24 hours');
end $$;
