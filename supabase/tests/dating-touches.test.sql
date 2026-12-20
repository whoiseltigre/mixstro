-- Prompts, pause, Connect "about" and Seen (20261220020000).
do $$
declare
  bass uuid := tests.musician('t_dt_bass', '{Bass}');
  drum uuid := tests.musician('t_dt_drum', '{Drums}');
  keys uuid := tests.musician('t_dt_keys', '{Keys}');
  r jsonb;
  cid bigint;
  pid bigint;
begin
  -- Prompts
  perform tests.login(bass);
  update public.profiles set prompts = '[{"q":"The song I could play forever","a":"Little Wing"}]' where id = bass;
  perform tests.ok((select jsonb_array_length(prompts) from public.profiles where id = bass) = 1, 'members save their own prompts');
  perform tests.denied('update public.profiles set prompts = ''[{"q":"a","a":"1"},{"q":"b","a":"2"},{"q":"c","a":"3"},{"q":"d","a":"4"}]'' where id = auth.uid()', 'at most three prompts', 'profiles_prompts_ok');
  perform tests.denied(format('update public.profiles set prompts = %L where id = auth.uid()', jsonb_build_array(jsonb_build_object('q', 'x', 'a', repeat('y', 161)))), 'answers stay short', 'profiles_prompts_ok');
  perform tests.denied('update public.profiles set prompts = ''[{"q":"x"}]'' where id = auth.uid()', 'an answer is required', 'profiles_prompts_ok');
  perform tests.ok((public.public_profile('t_dt_bass') -> 'prompts' -> 0 ->> 'a') = 'Little Wing', 'the public page carries prompts');

  -- Pause
  perform tests.login(drum);
  perform tests.ok(exists (select 1 from public.discoverable_profiles where id = bass), 'an active musician is discoverable');
  perform tests.login(bass);
  update public.profiles set paused_at = now() where id = bass;
  perform tests.login(drum);
  perform tests.ok(not exists (select 1 from public.discoverable_profiles where id = bass), 'a paused musician drops out of Today and search');
  perform tests.login(bass);
  update public.profiles set paused_at = null where id = bass;

  -- About: set by the sender while the request is open, carried onto the first message.
  perform tests.login(bass);
  r := public.request_connection(drum, 'Love that answer. Jam?');
  cid := (r->>'id')::bigint;
  perform public.set_connect_about(cid, 'The song I could play forever: Hendrix');
  perform tests.ok((select about from public.connections where id = cid) = 'The song I could play forever: Hendrix', 'the sender sets what the Connect was about');
  perform tests.login(drum);
  perform public.set_connect_about(cid, 'changed');
  perform tests.ok((select about from public.connections where id = cid) = 'The song I could play forever: Hendrix', 'the person asked cannot change it');
  perform tests.denied(format('update public.connections set about = %L where id = %s', 'x', cid), 'no direct writes to about', 'only the answer can change');
  r := public.answer_connection(bass, true);
  reset role;
  perform tests.ok((select about from public.messages where connection_id = cid order by id limit 1) = 'The song I could play forever: Hendrix', 'the first message carries what it was about');
  perform tests.login(bass);
  perform public.set_connect_about(cid, 'later');
  perform tests.ok((select about from public.connections where id = cid) = 'The song I could play forever: Hendrix', 'it cannot change after the answer');

  -- Seen
  perform tests.login(drum);
  perform public.mark_chat_read(cid);
  reset role;
  perform tests.ok((select to_read_at is not null and from_read_at is null from public.connections where id = cid), 'reading marks only your own side');
  perform tests.login(keys);
  perform public.mark_chat_read(cid);
  reset role;
  perform tests.ok((select from_read_at is null from public.connections where id = cid), 'someone outside the chat marks nothing');
  perform tests.login(drum);
  perform tests.denied(format('update public.connections set from_read_at = now() where id = %s', cid), 'no direct writes to read times', 'only the answer can change');

  -- A fresh request can't arrive pre-filled.
  perform tests.login(keys);
  insert into public.connections (from_id, to_id, status, note, about, to_read_at) values (keys, bass, 'pending', 'Hi there', 'fake', now()) returning id into pid;
  reset role;
  perform tests.ok((select about is null and to_read_at is null from public.connections where id = pid), 'a direct insert starts with no about and nothing read');
end $$;
