-- Security review M11: while an account was being deleted, its owner could keep uploading, so a
-- file could land after the final scan and outlive the account; and two runs (the request and
-- the 15-minute job) could work the same deletion at once with separately read retry counts.
--
-- - Once a deletion is requested, that account can't upload or replace files (restrictive
--   storage policies, on top of the existing ones).
-- - claim_account_deletion: one run at a time per account, attempts counted atomically. A claim
--   older than 10 minutes counts as abandoned.
-- The app also scans files again after removing the login and only then marks the deletion done.
-- Safe to run twice.

alter table public.account_deletions add column if not exists claimed_at timestamptz;

-- True while a deletion for this account is requested and not finished.
create or replace function public.account_deletion_pending(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.account_deletions where profile_id = p_uid and completed_at is null);
$$;
revoke all on function public.account_deletion_pending(uuid) from public, anon;
grant execute on function public.account_deletion_pending(uuid) to authenticated, service_role;

drop policy if exists "no uploads while deleting" on storage.objects;
create policy "no uploads while deleting" on storage.objects as restrictive for insert to authenticated
  with check (not public.account_deletion_pending(auth.uid()));
drop policy if exists "no replacing while deleting" on storage.objects;
create policy "no replacing while deleting" on storage.objects as restrictive for update to authenticated
  using (not public.account_deletion_pending(auth.uid()));

-- Records the request (if new) and claims this run. Returns the attempt number, or null when the
-- deletion is already complete or another run holds a fresh claim.
create or replace function public.claim_account_deletion(p_uid uuid)
returns integer language plpgsql volatile security definer set search_path = public as $$
declare
  n integer;
begin
  insert into public.account_deletions (profile_id, attempts, claimed_at, last_error)
  values (p_uid, 1, now(), null)
  on conflict (profile_id) do update
    set attempts = public.account_deletions.attempts + 1, claimed_at = now(), last_error = null
    where public.account_deletions.completed_at is null
      and (public.account_deletions.claimed_at is null or public.account_deletions.claimed_at < now() - interval '10 minutes')
  returning attempts into n;
  return n;
end $$;
revoke all on function public.claim_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.claim_account_deletion(uuid) to service_role;
