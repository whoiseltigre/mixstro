import { parseClip, type ClipProvider } from "./clips";
import { findMusic, type FoundTrack } from "./music-finder";

/**
 * "Build my profile": one pasted link (or just a name) becomes everything we can find about a
 * musician. Each kind of link tells us something different:
 *
 *   YouTube channel   → name, photo, latest videos (the channel's public RSS feed, no key needed)
 *   YouTube video     → the video, and through its channel everything above
 *   SoundCloud        → name and photo (profile) or the track itself (oEmbed)
 *   Spotify           → name and photo (artist) or the track or album itself (oEmbed)
 *   Apple Music       → the name in the link (artist) or the song or album itself
 *   Bandcamp          → name and photo from the page, plus the release
 *   Linktree          → name, photo and every music link on it, each followed as above
 *   A name            → nothing extra, it goes straight to the search below
 *
 * Then the name runs through the same catalog search as "Find it by your artist name" (Apple
 * Music songs and photo, Deezer photo). Bands and releases by year are found in the browser
 * afterwards (journey import), and influences from "sounds like". Nothing here is saved: the
 * person reviews it all first.
 */

export type FoundSource = { provider: ClipProvider | "linktree" | "name"; label: string; detail: string; url?: string };
export type FoundSong = FoundTrack | { title: string; url: string; thumb?: string; source: "SoundCloud" | "Spotify" | "Bandcamp" };
export type FoundProfile = {
  /** The name you release under, as the services spell it. */
  name: string;
  photo?: string;
  genre?: string;
  sources: FoundSource[];
  songs: FoundSong[];
};

const SONGS_MAX = 6;
const UA = { "User-Agent": "Mozilla/5.0 (compatible; MixstroBot/1.0; +https://mixstro.com)" };

async function get(url: string, kind: "json" | "text" = "json"): Promise<unknown> {
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!res.ok) return null;
    return kind === "json" ? await res.json() : await res.text();
  } catch {
    return null;
  }
}

const decode = (s = "") =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

function meta(html: string, prop: string) {
  const a = html.match(new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`))?.[1];
  const b = html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${prop}"`))?.[1];
  return a ?? b ? decode(a ?? b) : undefined;
}

type Oembed = { title?: string; author_name?: string; author_url?: string; thumbnail_url?: string };
const oembed = (endpoint: string) => get(endpoint) as Promise<Oembed | null>;

/** What one link adds. `name` is our best guess at the musician's name from it. */
type Bit = { name?: string; photo?: string; sources: FoundSource[]; songs: FoundSong[]; follow?: string[] };
const empty = (): Bit => ({ sources: [], songs: [] });

export function asUrl(raw: string): URL | null {
  const t = raw.trim();
  if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(t)) return null;
  try {
    return new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
}

const hostOf = (u: URL) => u.hostname.replace(/^(www\.|m\.)/, "").toLowerCase();

/** A YouTube channel page (youtube.com/@name, /channel/UC…, /c/name, /user/name). */
async function youtubeChannel(url: string): Promise<Bit> {
  const html = (await get(url, "text")) as string | null;
  if (!html) return empty();
  const name = meta(html, "og:title");
  const photo = meta(html, "og:image");
  const channelId = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1] ?? html.match(/"channelId":"(UC[\w-]{22})"/)?.[1];
  const songs: FoundSong[] = [];
  if (channelId) {
    const feed = (await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, "text")) as string | null;
    for (const entry of (feed ?? "").split("<entry>").slice(1, 1 + SONGS_MAX)) {
      const id = entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
      const title = entry.match(/<title>([^<]*)<\/title>/)?.[1];
      if (id && title) songs.push({ title: decode(title), url: `https://www.youtube.com/watch?v=${id}`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, source: "YouTube" });
    }
  }
  // A channel lists its other links ("SoundCloud", "Bandcamp"…) in its about section; follow the music ones.
  const follow = [...new Set([...html.matchAll(/"url":"(https?:\/\/(?:[\w-]+\.)?(?:soundcloud\.com|bandcamp\.com|linktr\.ee|open\.spotify\.com)[^"]*)"/g)].map((m) => m[1].replace(/\\u0026/g, "&")))].slice(0, 4);
  return {
    name,
    photo,
    songs,
    follow,
    sources: name ? [{ provider: "youtube", label: name, detail: songs.length ? `YouTube · ${songs.length} recent videos` : "YouTube channel", url }] : [],
  };
}

async function fromLink(u: URL, depth = 0): Promise<Bit> {
  const host = hostOf(u);
  const url = u.toString();
  const clip = parseClip(url);

  if (host === "youtube.com" || host === "youtu.be" || host === "music.youtube.com") {
    if (clip?.provider === "youtube") {
      const o = await oembed(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(clip.url)}`);
      const song: FoundSong = { title: o?.title ?? "Video", url: clip.url, thumb: clip.thumb, source: "YouTube" };
      if (o?.author_url && depth === 0) {
        const channel = await youtubeChannel(o.author_url);
        return { ...channel, name: channel.name ?? o.author_name, songs: [song, ...channel.songs.filter((s) => s.url !== song.url)] };
      }
      return { name: o?.author_name, songs: [song], sources: o?.author_name ? [{ provider: "youtube", label: o.author_name, detail: "YouTube video", url: clip.url }] : [] };
    }
    if (/^\/(@[\w.-]+|channel\/UC[\w-]{22}|c\/[\w.-]+|user\/[\w.-]+)/.test(u.pathname)) return youtubeChannel(`https://www.youtube.com${u.pathname.split("/").slice(0, u.pathname.startsWith("/@") ? 2 : 3).join("/")}`);
    return empty();
  }

  if (host === "soundcloud.com") {
    const o = await oembed(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(`https://soundcloud.com${u.pathname}`)}`);
    if (!o) return empty();
    if (clip) {
      return {
        name: o.author_name,
        songs: [{ title: decode(o.title?.replace(new RegExp(` by ${o.author_name}$`), "")), url: clip.url, thumb: o.thumbnail_url, source: "SoundCloud" }],
        sources: [{ provider: "soundcloud", label: o.author_name ?? "SoundCloud", detail: "SoundCloud track", url: clip.url }],
      };
    }
    return { name: o.author_name ?? o.title, photo: o.thumbnail_url, songs: [], sources: [{ provider: "soundcloud", label: o.author_name ?? o.title ?? "SoundCloud", detail: "SoundCloud profile", url }] };
  }

  if (host === "open.spotify.com") {
    const o = await oembed(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
    if (!o) return empty();
    if (/\/artist\//.test(u.pathname)) return { name: o.title, photo: o.thumbnail_url, songs: [], sources: [{ provider: "spotify", label: o.title ?? "Spotify", detail: "Spotify artist", url }] };
    if (clip) return { songs: [{ title: o.title ?? "Spotify", url: clip.url, thumb: o.thumbnail_url, source: "Spotify" }], sources: [{ provider: "spotify", label: o.title ?? "Spotify", detail: "Spotify", url: clip.url }] };
    return empty();
  }

  if (host === "music.apple.com") {
    // music.apple.com/us/artist/khruangbin/478520598: the slug is the name, which the search below uses.
    const slug = u.pathname.match(/\/artist\/([^/]+)\/\d+/)?.[1];
    if (slug) return { name: decodeURIComponent(slug).replace(/-/g, " "), songs: [], sources: [] };
    return empty();
  }

  if (host.endsWith(".bandcamp.com")) {
    const page = (await get(`https://${host}${clip ? "" : "/music"}`, "text")) as string | null;
    const name = page ? (meta(page, "og:site_name") ?? meta(page, "og:title")) : undefined;
    const songs: FoundSong[] = [];
    if (clip) {
      const { lookupTrack } = await import("@/app/(app)/me/projects/actions");
      const info = await lookupTrack(clip.url).catch(() => ({}) as { title?: string; thumb?: string; url?: string });
      songs.push({ title: info.title ?? "Bandcamp", url: info.url ?? clip.url, thumb: info.thumb, source: "Bandcamp" });
    }
    return { name, photo: page ? meta(page, "og:image") : undefined, songs, sources: name ? [{ provider: "bandcamp", label: name, detail: "Bandcamp", url }] : [] };
  }

  if (host === "linktr.ee" && depth === 0) {
    const html = (await get(`https://linktr.ee${u.pathname.split("/").slice(0, 2).join("/")}`, "text")) as string | null;
    const data = html?.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
    if (!data) return empty();
    try {
      const props = (JSON.parse(data) as { props?: { pageProps?: { pageTitle?: string; username?: string; account?: { profilePictureUrl?: string }; links?: { url?: string }[]; socialLinks?: { url?: string }[] } } }).props?.pageProps;
      const links = [...(props?.links ?? []), ...(props?.socialLinks ?? [])].map((l) => l.url).filter((x): x is string => Boolean(x));
      const name = (props?.pageTitle ?? props?.username ?? "").replace(/^@/, "") || undefined;
      return {
        name,
        photo: props?.account?.profilePictureUrl,
        songs: [],
        follow: links,
        sources: [{ provider: "linktree", label: name ?? "Linktree", detail: `Linktree · ${links.length} links`, url }],
      };
    } catch {
      return empty();
    }
  }

  return empty();
}

/** The links worth following from a Linktree or a channel: music services only, a few at most. */
function musicLinks(urls: string[]): URL[] {
  const ok = (h: string) => /^(youtube\.com|youtu\.be|soundcloud\.com|open\.spotify\.com|music\.apple\.com)$/.test(h) || h.endsWith(".bandcamp.com");
  const seen = new Set<string>();
  const out: URL[] = [];
  for (const raw of urls) {
    const u = asUrl(raw);
    if (!u || !ok(hostOf(u))) continue;
    // One of each service is plenty: a Linktree often has five Spotify links to the same artist.
    const key = hostOf(u).endsWith(".bandcamp.com") ? "bandcamp" : hostOf(u);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(u);
  }
  return out.slice(0, 5);
}

/** The most common name across sources wins; a Linktree title or channel name breaks ties. */
function pickName(parts: Bit[], fallback: string) {
  const counts = new Map<string, { name: string; n: number }>();
  for (const p of parts) {
    if (!p.name) continue;
    const k = p.name.toLowerCase().replace(/\s+/g, " ").trim();
    counts.set(k, { name: p.name.trim(), n: (counts.get(k)?.n ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n)[0]?.name ?? fallback;
}

export async function findProfile(input: string): Promise<FoundProfile | null> {
  const q = input.trim().slice(0, 300);
  if (q.length < 2) return null;
  const u = asUrl(q);
  const parts: Bit[] = [];
  if (u) {
    const first = await fromLink(u);
    parts.push(first);
    const more = await Promise.all(musicLinks(first.follow ?? []).filter((x) => x.toString() !== u.toString()).map((x) => fromLink(x, 1)));
    parts.push(...more);
  }
  const name = pickName(parts, u ? "" : q);
  if (!name) return null;

  // The catalogs: Apple Music songs and an artist photo for the same name.
  const catalog = (await findMusic(name).catch(() => [])).find((a) => a.name.toLowerCase() === name.toLowerCase());
  if (catalog?.tracks.length) {
    parts.push({
      songs: catalog.tracks,
      photo: catalog.image,
      sources: [{ provider: "apple_music", label: catalog.name, detail: `Apple Music · ${catalog.tracks.filter((t) => t.source === "Apple Music").length} songs${catalog.genre ? ` · ${catalog.genre}` : ""}` }],
    });
  }

  const songs: FoundSong[] = [];
  const seen = new Set<string>();
  for (const s of parts.flatMap((p) => p.songs)) {
    const id = parseClip(s.url)?.id ?? s.url;
    if (seen.has(id)) continue;
    seen.add(id);
    songs.push(s);
  }
  const sources = parts.flatMap((p) => p.sources);
  // A typed name with nothing in the catalogs can still have bands on MusicBrainz, which the browser looks up next.
  if (u && !songs.length && !sources.length) return null;
  return {
    name,
    // A photo from a page you pointed us at beats a catalog photo, which may be of someone else with your name.
    photo: parts.find((p) => p.photo)?.photo,
    genre: catalog?.genre,
    sources: sources.length ? sources : [{ provider: "name", label: name, detail: "Found by name" }],
    songs: songs.slice(0, 12),
  };
}

/** Hosts a found photo may come from, for the photo proxy (so it can be saved as your own). */
export const PHOTO_HOSTS = [/\.mzstatic\.com$/, /\.dzcdn\.net$/, /\.ytimg\.com$/, /\.ggpht\.com$/, /\.googleusercontent\.com$/, /\.sndcdn\.com$/, /\.bcbits\.com$/, /\.scdn\.co$/, /\.spotifycdn\.com$/, /\.linktr\.ee$/];
