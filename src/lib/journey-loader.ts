"use client";

import type { JourneyAct, JourneyArtist } from "./journey-types";
import { mbJourney, mbSearch, norm } from "./musicbrainz";

/**
 * Everything journey import finds for one exact name, without the "Is this you?" step: your own
 * releases from Apple Music, and the bands MusicBrainz knows you were in, each with Apple links
 * where Apple has the release. Used by "Build my profile", where the person already told us who
 * they are by pasting their link. Acts arrive one at a time through `onAct`.
 */
export async function loadJourneyByName(name: string, onAct: (act: JourneyAct) => void, signal?: AbortSignal): Promise<void> {
  const term = name.trim();
  if (term.length < 2) return;
  const live = () => !signal?.aborted;

  const enrich = async (act: JourneyAct) => {
    if (!act.releases.length) return act;
    try {
      const res = await fetch("/api/music/journey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acts: [act] }), signal });
      return ((await res.json()) as { acts?: JourneyAct[] }).acts?.[0] ?? act;
    } catch {
      return act;
    }
  };

  const [apple, mb] = await Promise.all([
    fetch(`/api/music/journey?name=${encodeURIComponent(term)}`, { signal })
      .then((r) => r.json() as Promise<{ apple?: JourneyArtist }>)
      .catch(() => ({}) as { apple?: JourneyArtist }),
    mbSearch(term).catch(() => [] as JourneyArtist[]),
  ]);
  if (!live()) return;

  const tasks: Promise<unknown>[] = [];
  if (apple.apple) {
    tasks.push(
      fetch(`/api/music/journey?id=${encodeURIComponent(apple.apple.id)}`, { signal })
        .then((r) => r.json() as Promise<{ acts?: JourneyAct[] }>)
        .then((body) => body.acts?.[0] && live() && onAct({ ...body.acts[0], name: term }))
        .catch(() => {}),
    );
  }
  // Only an exact name: a namesake's bands on your profile would be worse than none.
  const match = mb.find((a) => norm(a.name) === norm(term));
  if (match) {
    const enriching: Promise<unknown>[] = [];
    tasks.push(
      mbJourney(match.id.slice(3), { skipOwn: Boolean(apple.apple), onAct: (act) => enriching.push(enrich(act).then((e) => live() && onAct(e))) })
        .catch(() => null)
        .then(() => Promise.all(enriching)),
    );
  }
  await Promise.allSettled(tasks);
}
