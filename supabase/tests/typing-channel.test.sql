-- Typing dots: only the two people in an accepted connection pass the private-channel check.
do $$
declare
  bass uuid := tests.musician('t_bass', '{Bass}');
  drum uuid := tests.musician('t_drum', '{Drums}');
  other uuid := tests.musician('t_other', '{Keys}');
  r jsonb;
  cid bigint;
  pid bigint;
begin
  perform tests.login(bass);
  r := public.request_connection(drum, 'Want to jam?');
  perform tests.login(drum);
  r := public.request_connection(bass, 'Yes!');
  reset role;
  select id into cid from public.connections where least(from_id, to_id) = least(bass, drum) and greatest(from_id, to_id) = greatest(bass, drum);

  perform tests.login(bass);
  perform tests.ok(public.is_typing_topic_member('typing:' || cid), 'one side of the chat may use its typing channel');
  r := public.request_connection(other, 'Hey');
  reset role;
  select id into pid from public.connections where from_id = bass and to_id = other;

  perform tests.login(drum);
  perform tests.ok(public.is_typing_topic_member('typing:' || cid), 'the other side may too');
  perform tests.login(other);
  perform tests.ok(not public.is_typing_topic_member('typing:' || cid), 'someone outside the chat may not');
  perform tests.ok(not public.is_typing_topic_member('typing:' || pid), 'a request not yet accepted has no typing channel');
  perform tests.ok(not public.is_typing_topic_member('messages:' || cid), 'other topics are not covered');
  perform tests.ok(not public.is_typing_topic_member('typing:1;drop'), 'odd topic names are refused, not errors');
  reset role;
end $$;
