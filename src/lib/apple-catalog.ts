/**
 * Apple's music catalog, server side. Every Apple lookup in the app goes through here.
 *
 * With a MusicKit key set (APPLE_TEAM_ID, APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY) we use the
 * Apple Music API, which is the official, keyed catalog. Without a key we fall back to the free
 * iTunes Search API, which works in local development but turns away our Cloudflare servers, so
 * production needs the key.
 *
 * Results come back in the iTunes Search shape (artistName, trackViewUrl, artworkUrl100, ...) so
 * callers don't care which source answered. Catalog ids are the same numbers on both.
 */

export type CatalogItem = {
  wrapperType: "artist" | "track" | "collection";
  kind?: "song";
  artistId?: number;
  trackId?: number;
  collectionId?: number;
  artistName?: string;
  trackName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  /** An artist photo. Only the Apple Music API has these; iTunes artists have none. */
  artistImage?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  releaseDate?: string;
  trackViewUrl?: string;
  collectionViewUrl?: string;
  artistViewUrl?: string;
};

type Entity = "musicArtist" | "song" | "album";

const DAY = 86400;

export function appleMusicConfigured() {
  const { APPLE_TEAM_ID, APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY } = process.env;
  return Boolean(APPLE_TEAM_ID && APPLE_MUSIC_KEY_ID && APPLE_MUSIC_PRIVATE_KEY);
}

let token: { value: string; expires: number } | undefined;

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const text64 = (o: object) => b64url(new TextEncoder().encode(JSON.stringify(o)));

/**
 * A developer token: an ES256 JWT signed with the MusicKit key, reused for 12 hours.
 * Web Crypto, not node:crypto, so this file can sit in the same bundle as browser code.
 */
export async function appleDeveloperToken() {
  const now = Math.floor(Date.now() / 1000);
  if (token && token.expires - 60 > now) return token.value;
  const exp = now + 12 * 3600;
  const head = `${text64({ alg: "ES256", kid: process.env.APPLE_MUSIC_KEY_ID })}.${text64({ iss: process.env.APPLE_TEAM_ID, iat: now, exp })}`;
  const pem = process.env.APPLE_MUSIC_PRIVATE_KEY!.replace(/\\n/g, "\n").replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  // Web Crypto's ECDSA signature is already the raw r||s form a JWT wants.
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(head)));
  token = { value: `${head}.${b64url(sig)}`, expires: exp };
  return token.value;
}

const storefront = () => process.env.APPLE_MUSIC_STOREFRONT || "us";

/** GET an Apple Music API catalog path. Null on any failure, and a 404 is a plain null too. */
async function am<T>(path: string, timeout = 6000): Promise<T | null> {
  try {
    const res = await fetch(`https://api.music.apple.com/v1/catalog/${storefront()}/${path}`, {
      headers: { Authorization: `Bearer ${await appleDeveloperToken()}` },
      signal: AbortSignal.timeout(timeout),
      next: { revalidate: DAY },
    });
    if (!res.ok) {
      if (res.status !== 404) console.warn(`Apple Music API ${res.status} for ${path.split("?")[0]}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (e) {
    console.warn("Apple Music API failed", e);
    return null;
  }
}

async function itunes(path: string, timeout = 6000): Promise<CatalogItem[]> {
  try {
    const res = await fetch(`https://itunes.apple.com/${path}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(timeout), next: { revalidate: DAY } });
    if (!res.ok) {
      console.warn(`iTunes Search ${res.status} for ${path.split("?")[0]}`);
      return [];
    }
    return ((await res.json()) as { results?: CatalogItem[] }).results ?? [];
  } catch {
    return [];
  }
}

// Apple Music API resources → iTunes shape.

type Artwork = { url?: string };
type Resource = {
  id: string;
  type: "artists" | "songs" | "albums" | string;
  attributes?: {
    name?: string;
    artistName?: string;
    albumName?: string;
    genreNames?: string[];
    artwork?: Artwork;
    url?: string;
    releaseDate?: string;
    isSingle?: boolean;
    previews?: { url?: string }[];
  };
  relationships?: { tracks?: { data?: Resource[] } };
};

/** "…/{w}x{h}bb.jpg" → "…/100x100bb.jpg", the size iTunes gives, which callers resize. */
const art = (a?: Artwork) => a?.url?.replace("{w}x{h}", "100x100").replace("{f}", "jpg");
const num = (id: string) => (/^\d+$/.test(id) ? Number(id) : undefined);

function fromApple(r: Resource): CatalogItem | null {
  const a = r.attributes;
  if (!a?.name) return null;
  if (r.type === "artists") {
    return {
      wrapperType: "artist",
      artistId: num(r.id),
      artistName: a.name,
      primaryGenreName: a.genreNames?.[0],
      artistImage: a.artwork?.url?.replace("{w}x{h}", "500x500").replace("{f}", "jpg"),
      artistViewUrl: a.url,
    };
  }
  if (r.type === "songs") {
    return {
      wrapperType: "track",
      kind: "song",
      trackId: num(r.id),
      trackName: a.name,
      artistName: a.artistName,
      collectionName: a.albumName,
      primaryGenreName: a.genreNames?.[0],
      artworkUrl100: art(a.artwork),
      previewUrl: a.previews?.[0]?.url,
      releaseDate: a.releaseDate,
      trackViewUrl: a.url,
    };
  }
  if (r.type === "albums") {
    // iTunes marks singles and EPs in the name, and the rest of the app reads it from there.
    const name = a.isSingle && !/ - (Single|EP)$/.test(a.name) ? `${a.name} - Single` : a.name;
    return {
      wrapperType: "collection",
      collectionId: num(r.id),
      collectionName: name,
      artistName: a.artistName,
      primaryGenreName: a.genreNames?.[0],
      artworkUrl100: art(a.artwork),
      releaseDate: a.releaseDate,
      collectionViewUrl: a.url,
    };
  }
  return null;
}

const items = (list?: Resource[]) => (list ?? []).map(fromApple).filter((x): x is CatalogItem => Boolean(x));

const TYPE: Record<Entity, "artists" | "songs" | "albums"> = { musicArtist: "artists", song: "songs", album: "albums" };

/** Search the catalog for artists, songs or albums. */
export async function catalogSearch(term: string, entity: Entity, limit = 10): Promise<CatalogItem[]> {
  const q = term.trim();
  if (!q) return [];
  if (appleMusicConfigured()) {
    const type = TYPE[entity];
    const body = await am<{ results?: Record<string, { data?: Resource[] }> }>(`search?types=${type}&limit=${Math.min(limit, 25)}&term=${encodeURIComponent(q)}`);
    if (body) return items(body.results?.[type]?.data);
  }
  return itunes(`search?term=${encodeURIComponent(q)}&entity=${entity}&limit=${limit}`);
}

/**
 * Artists and albums for one term in a single request (the Apple Music API takes several types at
 * once), so a name lookup costs one round trip instead of two.
 */
export async function catalogSearchArtistsAndAlbums(term: string, limit = 25): Promise<{ artists: CatalogItem[]; albums: CatalogItem[] }> {
  const q = term.trim();
  if (!q) return { artists: [], albums: [] };
  if (appleMusicConfigured()) {
    const body = await am<{ results?: Record<string, { data?: Resource[] }> }>(`search?types=artists,albums&limit=${Math.min(limit, 25)}&term=${encodeURIComponent(q)}`);
    if (body) return { artists: items(body.results?.artists?.data), albums: items(body.results?.albums?.data) };
  }
  const [artists, albums] = await Promise.all([itunes(`search?term=${encodeURIComponent(q)}&entity=musicArtist&limit=${limit}`), itunes(`search?term=${encodeURIComponent(q)}&entity=album&limit=${limit}`)]);
  return { artists, albums };
}

/** The artist behind an album, for when an act shows up in album results but not artist ones. */
export async function albumArtist(albumId: number): Promise<CatalogItem | undefined> {
  if (appleMusicConfigured()) {
    const body = await am<{ data?: Resource[] }>(`albums/${albumId}/artists`);
    if (body) return items(body.data)[0];
  }
  return (await itunes(`lookup?id=${albumId}`)).find((r) => r.artistId) ?? undefined;
}

/** An artist's best-known songs, most popular first. */
export async function artistSongs(artistId: number, limit = 3): Promise<CatalogItem[]> {
  if (appleMusicConfigured()) {
    const body = await am<{ data?: Resource[] }>(`artists/${artistId}/view/top-songs?limit=${Math.min(limit, 20)}`);
    if (body) return items(body.data);
  }
  return (await itunes(`lookup?id=${artistId}&entity=song&limit=${limit + 1}`)).filter((r) => r.wrapperType === "track");
}

/** Every album, EP and single an artist has, as far as Apple pages go (a few hundred). */
export async function artistAlbums(artistId: number): Promise<CatalogItem[]> {
  if (appleMusicConfigured()) {
    const out: Resource[] = [];
    let path: string | undefined = `artists/${artistId}/albums?limit=100`;
    for (let page = 0; path && page < 4; page++) {
      const body: { data?: Resource[]; next?: string } | null = await am(path, 8000);
      if (!body) break;
      out.push(...(body.data ?? []));
      // `next` is a full path ("/v1/catalog/us/artists/…/albums?offset=100").
      path = body.next?.replace(/^\/v1\/catalog\/[^/]+\//, "");
    }
    if (out.length) return items(out);
  }
  return (await itunes(`lookup?id=${artistId}&entity=album&limit=200`, 8000)).filter((r) => r.wrapperType === "collection");
}

/**
 * A song or album id (from a music.apple.com link) → the item itself first, then its first
 * song with a preview. Same as iTunes lookup?id=…&entity=song.
 */
export async function songOrAlbum(id: string): Promise<CatalogItem[]> {
  if (appleMusicConfigured() && /^\d+$/.test(id)) {
    const song = await am<{ data?: Resource[] }>(`songs/${id}`);
    if (song?.data?.length) return items(song.data);
    const album = await am<{ data?: Resource[] }>(`albums/${id}?include=tracks`);
    if (album?.data?.length) {
      const first = album.data[0].relationships?.tracks?.data?.find((t) => t.attributes?.previews?.length);
      return items(first ? [album.data[0], first] : album.data);
    }
  }
  return itunes(`lookup?id=${id}&entity=song&limit=1`, 5000);
}
