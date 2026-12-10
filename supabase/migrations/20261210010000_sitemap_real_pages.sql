-- Sitemap: list only music pages worth finding on Google.
-- Before, every public page of a finished signup was listed, including near-empty pages and
-- the App Review and QA test accounts. Now a page needs at least one band or project on it,
-- and the test accounts are left out. Bands still need a listed member.
create or replace function public.sitemap_entries()
returns table (kind text, key text)
language sql stable security definer set search_path = public as $$
  with listed as (
    select p.id, p.username
    from public.profiles p
    where p.public_page
      and p.onboarded_at is not null
      and p.username::text <> 'appreview'
      and p.username::text not like 'qatest%'
      and (
        exists (select 1 from public.projects pr where pr.profile_id = p.id)
        or exists (select 1 from public.band_members bm where bm.profile_id = p.id)
      )
  )
  select 'profile', l.username::text from listed l
  union all
  select 'band', b.id::text
  from public.bands b
  where exists (select 1 from public.band_members bm join listed l on l.id = bm.profile_id where bm.band_id = b.id)
  limit 45000;
$$;
revoke all on function public.sitemap_entries() from public;
grant execute on function public.sitemap_entries() to anon, authenticated;
