-- Security review M07: finishing a notification intent updated by id alone, so a slow worker
-- whose claim had expired (10 minutes) and been taken over could overwrite the newer worker's
-- outcome. Now the worker passes the claimed_at it got from claim_notification_intents as a
-- lease, and the outcome is only recorded while that claim is still the current one.
-- Callers that don't pass it (the app version live now) behave as before. Safe to run twice.

drop function if exists public.finish_notification_intent(bigint, text, text);
create or replace function public.finish_notification_intent(p_id bigint, p_status text, p_error text default null, p_claimed_at timestamptz default null)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if p_status in ('sent', 'skipped') then
    update public.notification_intents set status = p_status, done_at = now(), last_error = null
    where id = p_id and (p_claimed_at is null or (status = 'sending' and claimed_at = p_claimed_at));
  else
    update public.notification_intents set
      status = case when attempts >= 6 then 'failed' else 'pending' end,
      next_at = now() + make_interval(mins => attempts * attempts),
      last_error = left(p_error, 300)
    where id = p_id and (p_claimed_at is null or (status = 'sending' and claimed_at = p_claimed_at));
  end if;
end;
$$;
revoke all on function public.finish_notification_intent(bigint, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.finish_notification_intent(bigint, text, text, timestamptz) to service_role;
