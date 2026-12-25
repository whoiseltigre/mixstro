-- Tracking links (20261225030000 + 040000): taps counted, sign-ups noted once (even before a profile exists), Pulse by link.
do $$
declare
  owner uuid := tests.musician('t_sl_owner');
  ada uuid := tests.musician('t_sl_ada', '{Drums}');
  ben uuid := tests.musician('t_sl_ben', '{Bass}');
  old uuid := tests.musician('t_sl_old', '{Keys}');
  friend uuid := tests.musician('t_sl_friend', '{Guitar}');
  fresh uuid := gen_random_uuid();
  cid bigint;
  r jsonb;
  x jsonb;
begin
  insert into public.pulse_viewers (profile_id) values (owner);
  update auth.users set created_at = now() - interval '30 days' where id = old;
  insert into auth.users (id, email) values (fresh, 't_sl_fresh@example.test');

  -- Only the server counts a tap; bad codes are ignored; nobody else can read or add counts.
  perform tests.anon();
  perform tests.denied('select public.link_click(''ig-reel-1'')', 'visitors cannot count taps themselves');
  perform tests.service();
  perform public.link_click('ig-reel-1');
  perform public.link_click('ig-reel-1');
  perform public.link_click('Bad Code!');
  perform tests.anon();
  perform tests.denied('select * from public.link_clicks', 'visitors cannot read taps');
  perform tests.denied('select public.save_signup_source(''ig-reel-1'')', 'visitors cannot note a signup source');
  reset role;
  perform tests.ok((select sum(n) from public.link_clicks where code = 'ig-reel-1') = 2, 'two taps counted');
  perform tests.ok(not exists (select 1 from public.link_clicks where code <> 'ig-reel-1'), 'a bad code is not counted');

  -- A new account notes its link once; the first one sticks.
  perform tests.login(ada);
  perform tests.ok(public.save_signup_source('ig-reel-1'), 'noting a link says it is saved');
  perform tests.ok(public.save_signup_source('creator-jo'), 'a second link still reports saved (the first)');
  perform tests.denied('select * from public.signup_sources', 'members cannot read sources');
  perform tests.ok(public.link_pulse() is null, 'members get no link numbers');
  perform tests.login(ben);
  perform public.save_signup_source('creator-jo');
  -- An account older than 7 days is not credited to an ad it taps later.
  perform tests.login(old);
  perform tests.ok(not public.save_signup_source('ig-reel-1'), 'old account: not saved, browser keeps nothing useful');
  -- Signup has started but no profile yet: still noted.
  perform tests.login(fresh);
  perform tests.ok(public.save_signup_source('creator-jo'), 'an account with no profile yet is noted');
  reset role;
  perform tests.ok((select code from public.signup_sources where profile_id = ada) = 'ig-reel-1', 'first link wins');
  perform tests.ok(not exists (select 1 from public.signup_sources where profile_id = old), 'old accounts are not credited');

  -- Ada got into a two-way chat in her first week; Ben only sent a message nobody answered.
  cid := tests.connect(ada, friend);
  insert into public.messages (connection_id, sender_id, body) values (cid, ada, 'Hey!'), (cid, friend, 'Hi Ada');
  cid := tests.connect(ben, friend);
  insert into public.messages (connection_id, sender_id, body) values (cid, ben, 'Hello?');
  update auth.users set created_at = now() - interval '8 days' where id in (ada, ben);
  update public.messages set created_at = now() - interval '7 days' where sender_id in (ada, ben, friend);
  update public.profiles set invite_source = 'page' where id = friend;

  perform tests.login(owner);
  r := public.link_pulse();
  select l into x from jsonb_array_elements(r->'links') l where l->>'code' = 'ig-reel-1';
  perform tests.ok((x->>'taps')::int = 2 and (x->>'signups')::int = 1 and (x->>'finished')::int = 1, 'ig-reel-1: 2 taps, 1 sign-up, finished');
  perform tests.ok((x->>'week1_known')::int = 1 and (x->>'chatted')::int = 1, 'ig-reel-1: chatted in week 1');
  select l into x from jsonb_array_elements(r->'links') l where l->>'code' = 'creator-jo';
  perform tests.ok((x->>'taps')::int = 0 and (x->>'signups')::int = 2 and (x->>'finished')::int = 1, 'creator-jo: two sign-ups, one finished');
  perform tests.ok((x->>'week1_known')::int = 1 and (x->>'chatted')::int = 0, 'creator-jo: no two-way chat in week 1');
  perform tests.ok(exists (select 1 from jsonb_array_elements(r->'links') l where l->>'code' = 'member:page'), 'member page sign-ups show too');
  perform tests.ok((r->'unknown'->>'signups')::int >= 1, 'sign-ups with no link are counted');
end $$;
