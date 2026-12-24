import { appleDeveloperToken, appleMusicConfigured } from "./apple-catalog";
import type { Artist } from "./onboarding";
import { artistId } from "./artists";
import { mergeHits, rankArtists } from "./artist-rank";

export { mergeHits, rankArtists };

/**
 * Artist search with photos, run on the server. Uses Apple Music once its
 * MusicKit key is set (APPLE_TEAM_ID, APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY),
 * otherwise Deezer, which needs no key.
 *
 * Artist ids are a slug of the name on every provider, so influence overlap
 * keeps matching when we switch providers.
 */
export type Provider = "apple" | "deezer";

const LIMIT = 8;
/** Ask providers for more than we show, so our own ranking has something to choose from. */
const FETCH = 25;

export function activeProvider(): Provider {
  return appleMusicConfigured() ? "apple" : "deezer";
}

export async function searchArtistsRemote(q: string): Promise<Artist[]> {
  const term = q.trim();
  if (!term) return [];
  if (activeProvider() !== "apple") return rankArtists(term, await deezerSearch(term)).slice(0, LIMIT).map(({ id, name, image, fans }) => ({ id, name, image, fans }));
  // Both at once. Apple's list has the best photos but no sense of who's famous, so "radio" put a
  // tiny act called Radio above Radiohead and "beyon" never found Beyoncé. Deezer knows fan counts
  // and fills in names Apple missed. Ids are name slugs on both, so they merge cleanly.
  const [apple, deezer] = await Promise.allSettled([searchApple(term), deezerSearch(term)]);
  if (apple.status === "rejected" && deezer.status === "rejected") throw apple.reason;
  const found = mergeHits(apple.status === "fulfilled" ? apple.value : [], deezer.status === "fulfilled" ? deezer.value : []);
  return rankArtists(term, found).slice(0, LIMIT).map(({ id, name, image, fans }) => ({ id, name, image, fans }));
}

type Ranked = Artist & { fans?: number };

function dedupe<T extends Artist>(list: T[]) {
  const seen = new Set<string>();
  return list.filter((a) => a.id && (seen.has(a.id) ? false : (seen.add(a.id), true)));
}

// Deezer: https://developers.deezer.com/api/search

type DeezerArtist = { id?: number; name: string; picture_medium?: string; picture_big?: string; nb_fan?: number };
type DeezerHit = Ranked;

function fromDeezer(a: DeezerArtist): DeezerHit {
  return {
    id: artistId(a.name),
    name: a.name,
    // Artists without a photo get a placeholder whose path has an empty hash ("/artist//").
    image: a.picture_big && !a.picture_big.includes("/artist//") ? a.picture_big : undefined,
    fans: a.nb_fan,
  };
}

async function deezerSearch(term: string): Promise<DeezerHit[]> {
  const url = `https://api.deezer.com/search/artist?q=${encodeURIComponent(term)}&limit=${FETCH}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`Deezer search failed: ${res.status}`);
  const body = (await res.json()) as { data?: DeezerArtist[]; error?: { message: string } };
  if (body.error) throw new Error(`Deezer search failed: ${body.error.message}`);
  return dedupe((body.data ?? []).map(fromDeezer));
}

// Apple Music: https://developer.apple.com/documentation/applemusicapi/search_for_catalog_resources

type AppleArtist = { attributes?: { name: string; artwork?: { url: string } } };

async function searchApple(term: string): Promise<Artist[]> {
  const storefront = process.env.APPLE_MUSIC_STOREFRONT || "us";
  const url = `https://api.music.apple.com/v1/catalog/${storefront}/search?types=artists&limit=${FETCH}&term=${encodeURIComponent(term)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${await appleDeveloperToken()}` },
    signal: AbortSignal.timeout(6000),
    next: { revalidate: 86400 },
  });
  if (!res.ok) throw new Error(`Apple Music search failed: ${res.status}`);
  const body = (await res.json()) as { results?: { artists?: { data?: AppleArtist[] } } };
  return dedupe(
    (body.results?.artists?.data ?? []).flatMap((a) =>
      a.attributes
        ? [{ id: artistId(a.attributes.name), name: a.attributes.name, image: a.attributes.artwork?.url.replace("{w}x{h}", "300x300") }]
        : [],
    ),
  );
}
