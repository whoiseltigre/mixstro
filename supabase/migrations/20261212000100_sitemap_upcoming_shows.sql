-- Sitemap: a band's show only counts while it is upcoming, the same window public_band() shows
-- (show_date >= yesterday). Otherwise a band whose only content was a past show stays listed
-- while its page says noindex. Same function as 20261212000000 otherwise. Safe to run twice.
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
        exists (select 1 from public.project_tracks t where t.profile_id = p.id)
        or char_length(coalesce(trim(p.bio), '')) >= 20
        or exists (select 1 from public.highlights h where h.profile_id = p.id)
      )
  ),
  members as (
    select bm.band_id, bm.profile_id, bm.project_id
    from public.band_members bm
    join public.profiles p on p.id = bm.profile_id
    where p.public_page and p.onboarded_at is not null
      and p.username::text <> 'appreview' and p.username::text not like 'qatest%'
  )
  select 'profile', l.username::text from listed l
  union all
  select 'band', b.id::text
  from public.bands b
  where exists (select 1 from members m where m.band_id = b.id)
    and b.name !~* '^(tbc|tbd|tba|untitled|no name|new band|band name|my band|test)\M'
    and (
      exists (select 1 from members m join public.project_tracks t on t.project_id = m.project_id where m.band_id = b.id)
      or char_length(coalesce(trim(b.bio), '')) >= 20
      or exists (select 1 from public.band_shows s where s.band_id = b.id and s.show_date >= current_date - 1)
    )
  limit 45000;
$$;
revoke all on function public.sitemap_entries() from public;
grant execute on function public.sitemap_entries() to anon, authenticated;
