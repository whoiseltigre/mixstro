-- Account deletion locks out uploads and runs one at a time (20261201050000, security M11).
do $$
declare
  a uuid := tests.musician('t_dl_a');
  b uuid := tests.musician('t_dl_b');
  n integer;
begin
  insert into storage.buckets (id, name, public) values ('clips', 'clips', true) on conflict do nothing;
  -- Before: a's own upload is allowed by the existing policies.
  perform tests.login(a);
  insert into storage.objects (bucket_id, name, owner) values ('clips', a::text || '/before.mp3', a);

  perform tests.service();
  n := public.claim_account_deletion(a);
  perform tests.ok(n = 1, 'first claim is attempt 1');
  perform tests.ok(public.claim_account_deletion(a) is null, 'a second run cannot claim while the first holds it');
  reset role;
  update public.account_deletions set claimed_at = now() - interval '11 minutes' where profile_id = a;
  perform tests.service();
  perform tests.ok(public.claim_account_deletion(a) = 2, 'an abandoned claim can be taken, attempts counted');

  perform tests.login(a);
  perform tests.denied(format('insert into storage.objects (bucket_id, name, owner) values (%L, %L, %L)', 'clips', a::text || '/after.mp3', a), 'no uploads while the account is being deleted');
  perform tests.login(b);
  insert into storage.objects (bucket_id, name, owner) values ('clips', b::text || '/ok.mp3', b);
  perform tests.ok(true, 'other people still upload');

  reset role;
  update public.account_deletions set completed_at = now() where profile_id = a;
  perform tests.service();
  perform tests.ok(public.claim_account_deletion(a) is null, 'a finished deletion is never claimed again');
  perform tests.login(a);
  perform tests.denied('select public.claim_account_deletion(auth.uid())', 'members cannot claim deletions');
end $$;
