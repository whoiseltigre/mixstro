import { artistSongs, catalogSearch } from "./apple-catalog";
import { rankArtists } from "./artist-search";
import { artistId } from "./artists";

/**
 * "Is this you?": type your band or artist name once and we look for your music everywhere we can.
 * Apple's catalog (see apple-catalog.ts) gives playable song links; Deezer adds the artist photo
 * when Apple has none, and the fan count we rank by; YouTube videos join in when YOUTUBE_API_KEY is set. SoundCloud,
 * Bandcamp and Spotify don't allow this kind of search for new apps, so those stay paste-a-link.
 */
export type FoundTrack = { title: string; url: string; thumb?: string; source: "Apple Music" | "YouTube" };
export type FoundArtist = { id: string; name: string; image?: string; fans?: number; genre?: string; tracks: FoundTrack[] };

async function json<T>(url: string, revalidate = 86400): Promise<T | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

async function appleArtists(name: string) {
  return (await catalogSearch(name, "musicArtist", 10)).filter((a) => a.artistId && a.artistName);
}

async function appleSongs(id: number): Promise<FoundTrack[]> {
  return (await artistSongs(id, 3))
    .filter((r) => r.kind === "song" && r.trackViewUrl && r.trackName)
    .slice(0, 3)
    .map((r) => ({
      title: r.trackName!,
      url: r.trackViewUrl!.replace(/[?&]uo=\d+/, ""),
      thumb: r.artworkUrl100?.replace("100x100bb", "300x300bb"),
      source: "Apple Music" as const,
    }));
}

async function deezerPhotos(name: string) {
  const body = await json<{ data?: { name: string; picture_big?: string; nb_fan?: number }[] }>(
    `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=10`,
  );
  // Several Deezer artists can share a name: keep the biggest, which is the one people usually mean.
  const map = new Map<string, { image?: string; fans?: number }>();
  for (const a of body?.data ?? []) {
    const id = artistId(a.name);
    if ((map.get(id)?.fans ?? -1) >= (a.nb_fan ?? 0)) continue;
    map.set(id, { image: a.picture_big?.includes("/artist//") ? undefined : a.picture_big, fans: a.nb_fan });
  }
  return map;
}

async function youtubeVideos(name: string): Promise<FoundTrack[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];
  const body = await json<{ items?: { id: { videoId?: string }; snippet: { title: string; channelTitle: string; thumbnails?: { high?: { url: string } } } }[] }>(
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=5&q=${encodeURIComponent(name)}&key=${key}`,
  );
  const n = artistId(name);
  return (body?.items ?? [])
    .filter((v) => v.id.videoId && (artistId(v.snippet.channelTitle).includes(n) || artistId(v.snippet.title).includes(n)))
    .slice(0, 2)
    .map((v) => ({ title: v.snippet.title, url: `https://www.youtube.com/watch?v=${v.id.videoId}`, thumb: v.snippet.thumbnails?.high?.url, source: "YouTube" as const }));
}

/** "The Low Tides" and "low tides" both become "low-tides", so a missing "The" still finds the band. */
const bare = (name: string) => artistId(name).replace(/^the-/, "");

/**
 * Up to four artists whose name starts with what you typed, best known first, each with a few
 * playable tracks. Typing "red hot" should offer Red Hot Chili Peppers before a small act that is
 * literally called "Red Hot", so starts-with matches are ranked by fans, not by exactness. A name
 * shared by several artists lends Deezer's photo and fans only to the first (Apple's top) one.
 */
export async function findMusic(name: string): Promise<FoundArtist[]> {
  const term = name.trim();
  if (term.length < 2) return [];
  const [artists, photos, videos] = await Promise.all([appleArtists(term), deezerPhotos(term), youtubeVideos(term)]);
  const seen = new Set<string>();
  const ranked = rankArtists(
    term,
    artists.map((a, order) => {
      const id = artistId(a.artistName!);
      const deezer = seen.has(id) ? undefined : photos.get(id);
      seen.add(id);
      return { id, name: a.artistName!, fans: deezer?.fans, deezerImage: deezer?.image, order, a };
    }),
  ).filter((x) => bare(x.name).startsWith(bare(term)));
  const close = ranked.sort((x, y) => (y.fans ?? 0) - (x.fans ?? 0) || x.order - y.order).slice(0, 4);
  const found = await Promise.all(
    close.map(async (x, i) => ({
      // Two artists can share a name ("Wilco" the band and a Dutch singer), so "Not me" needs Apple's own id.
      id: x.a.artistId ? `apple-${x.a.artistId}` : x.id,
      name: x.name,
      image: x.a.artistImage ?? x.deezerImage,
      fans: x.fans,
      genre: x.a.primaryGenreName,
      // YouTube results are matched on name only, so they go with the closest artist.
      tracks: [...(await appleSongs(x.a.artistId!)), ...(i === 0 ? videos : [])],
    })),
  );
  if (!found.length && videos.length) return [{ id: artistId(term), name: term, tracks: videos }];
  return found.filter((f) => f.tracks.length);
}
