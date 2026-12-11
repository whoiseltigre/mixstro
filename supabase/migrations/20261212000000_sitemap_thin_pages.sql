-- Sitemap: leave out pages with nothing to hear or read yet (outside site audit, Dec 2026).
-- A music page now needs a song, an "About me" of 20+ characters, or a highlight. A band page
-- needs a song, a bio of 20+ characters, or a show, and a real name (not "TBC", "TBD"...).
-- The pages themselves also say noindex until then (src/lib/indexable.ts). Safe to run twice.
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
      or exists (select 1 from public.band_shows s where s.band_id = b.id)
    )
  limit 45000;
$$;
revoke all on function public.sitemap_entries() from public;
grant execute on function public.sitemap_entries() to anon, authenticated;
