-- A worker whose claim was taken over can't overwrite the newer outcome (20261201040000, M07).
do $$
declare
  a uuid := tests.musician('t_nl_a');
  b uuid := tests.musician('t_nl_b');
  conn bigint;
  first public.notification_intents;
  second public.notification_intents;
begin
  conn := tests.connect(a, b);
  insert into public.messages (connection_id, sender_id, body) values (conn, a, 'lease test');
  perform tests.service();
  select * into first from public.claim_notification_intents(500) where recipient_id = b limit 1;
  perform tests.ok(first.id is not null, 'intent claimed');
  -- The claim goes stale and another worker takes it over.
  reset role;
  update public.notification_intents set claimed_at = now() - interval '11 minutes' where id = first.id;
  select * into first from public.notification_intents where id = first.id;
  perform tests.service();
  select * into second from public.claim_notification_intents(500) where id = first.id;
  perform tests.ok(second.id = first.id and second.claimed_at <> first.claimed_at, 'stale claim taken over');
  perform public.finish_notification_intent(first.id, 'failed', 'old worker', first.claimed_at);
  perform tests.ok((select status from public.notification_intents where id = first.id) = 'sending', 'old lease cannot record an outcome');
  perform public.finish_notification_intent(second.id, 'sent', null, second.claimed_at);
  perform tests.ok((select status from public.notification_intents where id = first.id) = 'sent', 'current lease records the outcome');
  perform tests.denied(format('select public.finish_notification_intent(%s, %L)', first.id, 'sent'), 'only the server can finish intents') from (select tests.login(a)) x;
end $$;
