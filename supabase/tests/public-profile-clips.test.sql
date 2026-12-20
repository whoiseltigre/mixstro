-- Songs and clips on the public page (20261220000000).
do $$
declare
  me uuid := tests.musician('t_ppc_me');
begin
  perform tests.login(me);
  insert into public.clips (profile_id, kind, provider, url) values
    (me, 'clip', 'youtube', 'https://www.youtube.com/watch?v=abc'),
    (me, 'band', null, 'The Secret Band');
  perform tests.anon();
  -- tests.musician already gives everyone one clip, so the new one is second.
  perform tests.ok(jsonb_array_length(public.public_profile('t_ppc_me') -> 'clips') = 2, 'signed-out visitors see the clips');
  perform tests.ok((public.public_profile('t_ppc_me') -> 'clips') ? 'https://www.youtube.com/watch?v=abc', 'the pasted link is listed');
  perform tests.ok(not (public.public_profile('t_ppc_me')::text like '%Secret Band%'), 'band names are not listed as clips');
end $$;
