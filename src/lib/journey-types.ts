/** Shapes shared by Journey import's browser (MusicBrainz) and server (Apple) halves. */

export type JourneyArtist = {
  /** "mb:<MBID>", "apple:<artistId>" or "bc:<bandcamp subdomain>". */
  id: string;
  name: string;
  kind: "person" | "group";
  /** "UK rock band", "Austin, TX", genre… whatever helps you tell namesakes apart. */
  hint?: string;
  since?: number;
  image?: string;
};

export type JourneySource = "apple" | "bandcamp";

export type JourneyRelease = {
  id: string;
  title: string;
  year?: number;
  type: string;
  url?: string;
  artwork?: string;
  /** Where `url` plays from. Unset means Apple Music (the only source before Bandcamp). */
  source?: JourneySource;
  /** Other services that have the same release. */
  also?: JourneySource[];
};

export const SOURCE_LABEL: Record<JourneySource, string> = { apple: "Apple Music", bandcamp: "Bandcamp" };

/**
 * Your own releases can come from Apple and Bandcamp both. Same title = same release: keep the
 * first one's link (Apple's, which already arrived) and note that the other service has it too.
 */
export function mergeReleases(a: JourneyRelease[], b: JourneyRelease[]): JourneyRelease[] {
  const key = (r: JourneyRelease) => r.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const out = a.map((r) => ({ ...r }));
  for (const r of b) {
    const same = out.find((x) => key(x) === key(r));
    if (!same) out.push(r);
    else {
      const src = r.source ?? "apple";
      if (src !== (same.source ?? "apple") && !same.also?.includes(src)) same.also = [...(same.also ?? []), src];
      same.year ??= r.year;
      same.artwork ??= r.artwork;
    }
  }
  return out.sort((x, y) => (y.year ?? 0) - (x.year ?? 0));
}

export type JourneyAct = {
  name: string;
  /** "self" is your own name; "band" one you were a member of. */
  relation: "self" | "band";
  startYear?: number;
  endYear?: number;
  role?: string;
  releases: JourneyRelease[];
};
