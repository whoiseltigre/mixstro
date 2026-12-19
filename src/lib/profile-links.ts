/**
 * Links to your other pages (Instagram, Spotify, YouTube…), shown as a row of tappable marks
 * on your profile. Stored as plain https URLs in profiles.links; the platform comes from the host.
 */

export const LINKS_MAX = 6;

export type LinkKind = "instagram" | "tiktok" | "youtube" | "spotify" | "apple_music" | "soundcloud" | "bandcamp" | "website";

export const LINK_LABEL: Record<LinkKind, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  spotify: "Spotify",
  apple_music: "Apple Music",
  soundcloud: "SoundCloud",
  bandcamp: "Bandcamp",
  website: "Website",
};

const HOSTS: [RegExp, LinkKind][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)spotify\.(com|link)$/, "spotify"],
  [/^music\.apple\.com$/, "apple_music"],
  [/(^|\.)(soundcloud\.com|on\.soundcloud\.com)$/, "soundcloud"],
  [/(^|\.)bandcamp\.com$/, "bandcamp"],
];

export function linkKind(url: string): LinkKind {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return HOSTS.find(([re]) => re.test(host))?.[1] ?? "website";
  } catch {
    return "website";
  }
}

/** Turns what someone typed into a clean https link, or null when it isn't a link. */
export function cleanLink(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  // "@name" alone is too ambiguous to guess a platform for.
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s.replace(/^http:\/\//i, "https://"));
    if (u.protocol !== "https:" || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    const out = u.toString();
    return out.length <= 300 ? out : null;
  } catch {
    return null;
  }
}

/** Short text for a link that has no mark of its own, e.g. "lowtidetrio.com". */
export function linkHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export const SAMPLE_LINKS: Record<string, string[]> = {
  maya: ["https://www.instagram.com/", "https://open.spotify.com/", "https://www.youtube.com/"],
  eli: ["https://www.instagram.com/", "https://bandcamp.com/"],
};

export const SAMPLE_RATE: Record<string, string> = { maya: "From $150 a night" };

/** Example musicians show their music through projects; no loose clips. */
export const SAMPLE_CLIPS: Record<string, string[]> = {};

/** "Open to" choices that are paid work. The starting price only shows next to one of these. */
export const PAID_OPEN_TO = ["sessions", "gigs", "teaching", "fill_in"];
