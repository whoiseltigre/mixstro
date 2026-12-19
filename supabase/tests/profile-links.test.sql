-- Profile links and starting price (20261219000000).
do $$
declare
  me uuid := tests.musician('t_pl_me');
  other uuid := tests.musician('t_pl_other');
begin
  perform tests.login(me);
  update public.profiles set links = array['https://www.instagram.com/someone', 'https://open.spotify.com/artist/x'], rate = 'From $150 a night' where id = me;
  perform tests.ok((select cardinality(links) from public.profiles where id = me) = 2, 'members save their own links');
  perform tests.ok((select rate from public.profiles where id = me) = 'From $150 a night', 'members save their own rate');
  perform tests.denied(format('update public.profiles set links = array[%L] where id = auth.uid()', 'javascript:alert(1)'), 'links must be https', 'profiles_links_ok');
  perform tests.denied('update public.profiles set links = array_fill(''https://a.com''::text, array[7]) where id = auth.uid()', 'at most six links', 'profiles_links_ok');
  perform tests.denied('update public.profiles set rate = repeat(''x'', 41) where id = auth.uid()', 'rate stays short', 'profiles_rate_length');
  update public.profiles set links = array['https://evil.com'] where id = other;
  perform tests.ok((select links from public.profiles where id = other) = '{}', 'members cannot change someone else''s links');
  perform tests.ok((public.public_profile('t_pl_me') ->> 'rate') = 'From $150 a night', 'the public page carries the rate');
end $$;
