-- Typing dots in 1:1 chats (live-chat.tsx) travel as Realtime broadcasts on a private channel
-- named typing:<connection id>. Private channels are checked against policies on
-- realtime.messages: only the two people in an accepted connection may listen or send.
-- Nothing is stored and no message text is sent. Safe to run twice.

create or replace function public.is_typing_topic_member(p_topic text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_topic ~ '^typing:[0-9]{1,18}$' then exists (
      select 1 from public.connections c
      where c.id = substring(p_topic from 8)::bigint
        and c.status = 'accepted'
        and auth.uid() in (c.from_id, c.to_id)
    )
    else false
  end;
$$;
revoke all on function public.is_typing_topic_member(text) from public, anon;
grant execute on function public.is_typing_topic_member(text) to authenticated;

-- realtime.messages exists only on Supabase (not in the plain-Postgres test replay).
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "typing: chat members listen" on realtime.messages';
    execute $p$create policy "typing: chat members listen" on realtime.messages for select to authenticated
      using (realtime.messages.extension = 'broadcast' and public.is_typing_topic_member((select realtime.topic())))$p$;
    execute 'drop policy if exists "typing: chat members send" on realtime.messages';
    execute $p$create policy "typing: chat members send" on realtime.messages for insert to authenticated
      with check (realtime.messages.extension = 'broadcast' and public.is_typing_topic_member((select realtime.topic())))$p$;
  end if;
end $$;
