import type { BandPage } from "./band-shared";
import type { PublicPage } from "./public-profile";

/**
 * Which public pages are worth showing on Google. A page that is only a name and a few
 * influences (or a band called "TBC" with no music) reads as an empty room to a stranger,
 * so it stays reachable by its link but out of search until there is something to hear or read.
 * Keep in step with public.sitemap_entries() (migration 20261212000000_sitemap_thin_pages.sql).
 */

/** App Review and QA accounts. */
export function isTestAccount(username: string) {
  const u = username.toLowerCase();
  return u === "appreview" || u.startsWith("qatest");
}

/** "TBC", "TBD", "Untitled", "New band": names people type before the band has one. */
export function isPlaceholderBandName(name: string) {
  return /^(tbc|tbd|tba|untitled|no name|new band|band name|my band|test)\b/i.test(name.trim());
}

export function profileIsIndexable(page: PublicPage) {
  if (isTestAccount(page.person.username)) return false;
  const hasMusic = page.projects.some((p) => p.tracks.length > 0);
  const hasBio = Boolean(page.person.bio && page.person.bio.length >= 20);
  return hasMusic || hasBio || page.highlights.length > 0;
}

export function bandIsIndexable(band: BandPage) {
  if (band.sample) return false;
  if (isPlaceholderBandName(band.name)) return false;
  if (band.members.every((m) => isTestAccount(m.username))) return false;
  return band.tracks.length > 0 || Boolean(band.bio && band.bio.length >= 20) || band.shows.length > 0;
}

export const NOINDEX = { index: false, follow: true } as const;
