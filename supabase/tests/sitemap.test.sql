-- Sitemap leaves out pages with nothing to hear or read yet (20261212000000).
do $$
declare
  song uuid := tests.musician('t_sm_song');
  about uuid := tests.musician('t_sm_about');
  empty uuid := tests.musician('t_sm_empty');
  qa uuid := tests.musician('qatest_sm');
  p1 bigint; p2 bigint; p3 bigint; p4 bigint; real_band bigint; tbc bigint; old_show bigint;
  keys text[];
begin
  insert into public.projects (profile_id, name, start_year) values (song, 'Real Band', 2020) returning id into p1;
  insert into public.project_tracks (project_id, profile_id, provider, url) values (p1, song, 'youtube', 'https://youtu.be/x');
  insert into public.projects (profile_id, name, start_year) values (empty, 'TBC', 2026) returning id into p2;
  insert into public.projects (profile_id, name, start_year) values (qa, 'QA Band', 2026) returning id into p3;
  update public.profiles set bio = 'Session bassist, twenty years of pit gigs.' where id = about;
  insert into public.bands (name) values ('Real Band') returning id into real_band;
  insert into public.bands (name) values ('TBC') returning id into tbc;
  insert into public.projects (profile_id, name, start_year) values (about, 'Gone Quiet', 2019) returning id into p4;
  insert into public.bands (name) values ('Gone Quiet') returning id into old_show;
  insert into public.band_members (band_id, profile_id, project_id) values (real_band, song, p1), (tbc, empty, p2), (old_show, about, p4);
  insert into public.band_shows (band_id, show_date, venue) values (old_show, current_date - 30, 'The Parish');

  perform tests.anon();
  select array_agg(kind || ':' || key) into keys from public.sitemap_entries();
  perform tests.ok('profile:t_sm_song' = any(keys), 'a page with a song is listed');
  perform tests.ok('profile:t_sm_about' = any(keys), 'a page with an About me is listed');
  perform tests.ok(not ('profile:t_sm_empty' = any(keys)), 'a page with only a band name is left out');
  perform tests.ok(not ('profile:qatest_sm' = any(keys)), 'test accounts are left out');
  perform tests.ok(('band:' || real_band) = any(keys), 'a band with a song is listed');
  perform tests.ok(not (('band:' || tbc) = any(keys)), 'a band called TBC with no music is left out');
  perform tests.ok(not (('band:' || old_show) = any(keys)), 'a band whose only show is past is left out');
  reset role;
  update public.band_shows set show_date = current_date + 7 where band_id = old_show;
  perform tests.anon();
  select array_agg(kind || ':' || key) into keys from public.sitemap_entries();
  perform tests.ok(('band:' || old_show) = any(keys), 'an upcoming show counts');
end $$;
