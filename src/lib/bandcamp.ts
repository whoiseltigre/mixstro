import { norm } from "./musicbrainz";
import type { JourneyAct, JourneyArtist, JourneyRelease } from "./journey-types";

/**
 * Bandcamp, for Journey import. Bandcamp has no public API, so this uses the same lookup its own
 * search box uses, and reads release pages the way a link preview would. Many small, self-released
 * acts are on Bandcamp and nowhere else, and Bandcamp tells us where they're from, which is the
 * best way to tell two acts with the same name apart.
 *
 * Only artists on a *.bandcamp.com address are used; ids look like "bc:greigh".
 */

const UA = { "User-Agent": "Mozilla/5.0 (compatible; Mixstro/1.0; +https://mixstro.com)" };
const DAY = 86400;
const MAX_RELEASES = 12;

type Hit = { type: string; name: string; item_url_root?: string; location?: string; genre_name?: string; img?: string; is_label?: boolean };

const subdomain = (root?: string) => root?.match(/^https:\/\/([a-z0-9-]{1,63})\.bandcamp\.com\/?$/)?.[1];

/** Artists on Bandcamp called exactly `name` (several acts can share one). */
export async function bandcampArtists(name: string): Promise<JourneyArtist[]> {
  try {
    const res = await fetch("https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic", {
      method: "POST",
      headers: { ...UA, "Content-Type": "application/json" },
      body: JSON.stringify({ search_text: name, search_filter: "b", full_page: false, fan_id: null }),
      // The name lookup waits on this, so a slow Bandcamp mustn't hold up Apple's answer.
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return [];
    const hits = ((await res.json()) as { auto?: { results?: Hit[] } }).auto?.results ?? [];
    return hits
      .filter((h) => h.type === "b" && !h.is_label && norm(h.name) === norm(name) && subdomain(h.item_url_root))
      .slice(0, 3)
      .map((h) => ({
        id: `bc:${subdomain(h.item_url_root)}`,
        name: h.name,
        kind: "person" as const,
        hint: [h.location, h.genre_name].filter(Boolean).join(" · ") || undefined,
        image: h.img?.replace(/_\d+\.jpg$/, "_10.jpg"),
      }));
  } catch {
    return [];
  }
}

async function page(url: string): Promise<{ url: string; html: string } | null> {
  try {
    const res = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000), next: { revalidate: DAY } });
    return res.ok ? { url: res.url || url, html: await res.text() } : null;
  } catch {
    return null;
  }
}

type Ld = { "@type"?: string | string[]; name?: string; datePublished?: string; image?: string | string[]; numTracks?: number; additionalProperty?: { name: string; value: unknown }[]; byArtist?: { name?: string } };

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"');

const ldOf = (html: string): Ld | null => {
  const raw = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)?.[1];
  try {
    return raw ? (JSON.parse(raw) as Ld) : null;
  } catch {
    return null;
  }
};

/** One release page → a release that plays on Mixstro (the player needs the numeric id). */
function releaseFrom(url: string, html: string): JourneyRelease | null {
  const ld = ldOf(html);
  const kind = url.match(/\/(track|album)\//)?.[1];
  if (!ld?.name || !kind) return null;
  const idProp = ld.additionalProperty?.find((p) => p.name === (kind === "track" ? "track_id" : "item_id"))?.value;
  const clean = url.split(/[?#]/)[0].replace(/\/$/, "");
  const year = ld.datePublished ? new Date(ld.datePublished).getUTCFullYear() : undefined;
  const image = Array.isArray(ld.image) ? ld.image[0] : ld.image;
  return {
    id: clean,
    title: ld.name,
    year: year && !Number.isNaN(year) ? year : undefined,
    type: kind === "track" ? "Single" : (ld.numTracks ?? 0) > 0 && (ld.numTracks ?? 0) <= 6 ? "EP" : "Album",
    url: typeof idProp === "number" ? `${clean}#${kind}=${idProp}` : clean,
    artwork: image,
    source: "bandcamp",
  };
}

/** Everything on an artist's Bandcamp page, newest first, as their own act. */
export async function bandcampJourney(sub: string): Promise<{ name: string; acts: JourneyAct[] } | null> {
  if (!/^[a-z0-9-]{1,63}$/.test(sub)) return null;
  const home = await page(`https://${sub}.bandcamp.com/music`);
  if (!home) return null;
  let links: string[];
  // An artist with one release lands straight on it.
  if (/\/(track|album)\//.test(home.url)) links = [home.url];
  else {
    links = [...home.html.matchAll(/<li[^>]+data-item-id="(?:album|track)-\d+"[\s\S]*?<a href="([^"]+)"/g)]
      .map((m) => new URL(m[1], `https://${sub}.bandcamp.com`).toString())
      .filter((u) => u.startsWith(`https://${sub}.bandcamp.com/`))
      .slice(0, MAX_RELEASES);
  }
  const pages = await Promise.all(links.map((u) => (u === home.url ? Promise.resolve(home) : page(u))));
  const releases = pages
    .map((p) => (p ? releaseFrom(p.url, p.html) : null))
    .filter((r): r is JourneyRelease => Boolean(r))
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  if (!releases.length) return null;
  const name = decode(home.html.match(/<meta property="og:site_name" content="([^"]+)"/)?.[1] ?? sub);
  const years = releases.map((r) => r.year).filter((y): y is number => Boolean(y));
  return { name, acts: [{ name, relation: "self", startYear: years.length ? Math.min(...years) : undefined, releases }] };
}
