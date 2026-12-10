"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BackButton, Button, ButtonLink } from "@/components/ui";
import { Cover } from "@/components/player";
import { toast } from "@/components/toast";
import { useMyProjects } from "@/lib/projects-store";
import { TRACKS_MAX, thisYear, type Track } from "@/lib/projects";
import { mergeReleases, SOURCE_LABEL, type JourneyAct, type JourneyArtist, type JourneyRelease } from "@/lib/journey-types";
import { mbJourney, mbSearch } from "@/lib/musicbrainz";

/**
 * "We found your journey": type the name you release under, confirm it's you, and your
 * releases land on a timeline by year with the bands you were in suggested as projects.
 * One tap adds them all to your Projects.
 */
type Load = { acts: JourneyAct[]; done: boolean };

/** How many rows load a song preview straight away. */
const PREVIEW_ROWS = 4;

const earliest = (...ys: (number | undefined)[]) => {
  const known = ys.filter((y): y is number => Boolean(y));
  return known.length ? Math.min(...known) : undefined;
};

export default function ImportJourney() {
  const router = useRouter();
  const { projects, ready, save } = useMyProjects();
  const [name, setName] = useState("");
  const [found, setFound] = useState<{ q: string; artists: JourneyArtist[] }>({ q: "", artists: [] });
  const [looking, setLooking] = useState(false);
  const [chosen, setChosen] = useState<JourneyArtist>();
  const [loads, setLoads] = useState<Record<string, Load>>({});
  const started = useRef(new Set<string>());
  // The Bandcamp artist that shares a card with the Apple one of the same name.
  const bandcampFor = useRef(new Map<string, JourneyArtist>());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const seen = useRef(new Set<string>());
  const [busy, setBusy] = useState(false);
  const term = name.trim();

  useEffect(() => {
    if (term.length < 2 || chosen) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLooking(true);
      // Apple answers fast, MusicBrainz can take a while: show Apple's match first, then merge.
      const applePromise = fetch(`/api/music/journey?name=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json() as Promise<{ apple?: JourneyArtist; bandcamp?: JourneyArtist[]; image?: string }>)
        .catch(() => ({}) as { apple?: JourneyArtist; bandcamp?: JourneyArtist[]; image?: string });
      const mbPromise = mbSearch(term);
      const apple = await applePromise;
      if (ctrl.signal.aborted) return;
      // One card per name: Bandcamp's first match joins Apple's card (and lends it where they're
      // from); any other Bandcamp act by that name gets a card of its own.
      const bandcamp = apple.bandcamp ?? [];
      const lead = apple.apple ?? bandcamp[0];
      const rest = bandcamp.slice(1);
      if (apple.apple && bandcamp[0]) bandcampFor.current.set(apple.apple.id, bandcamp[0]);
      if (lead) setFound({ q: term, artists: [lead] });
      const mbArtists = await mbPromise;
      if (ctrl.signal.aborted) return;
      // Apple's match stays first, so the card they're already reading never swaps under them.
      // Its photo stays on it too: several acts share a name, and only Apple's is that photo.
      const artists = lead ? [lead, ...rest, ...mbArtists] : mbArtists;
      setFound({ q: term, artists });
      if (!ctrl.signal.aborted) setLooking(false);
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term, chosen]);

  const upsert = useCallback((id: string, act: JourneyAct) => {
    setLoads((all) => {
      const cur = all[id] ?? { acts: [], done: false };
      const same = cur.acts.find((x) => x.name === act.name || (x.relation === "self" && act.relation === "self"));
      // Your own act can arrive twice: releases from Apple, years from MusicBrainz. Keep the best of both.
      const merged = same
        ? { ...same, ...act, name: same.name, startYear: earliest(act.startYear, same.startYear), endYear: act.endYear ?? same.endYear, releases: mergeReleases(same.releases, act.releases) }
        : act;
      const acts = [...cur.acts.filter((x) => x !== same), merged].sort((a, b) => (a.relation === "self" ? -1 : b.relation === "self" ? 1 : (b.startYear ?? 0) - (a.startYear ?? 0)));
      return { ...all, [id]: { ...cur, acts } };
    });
  }, []);

  /**
   * Starts loading someone's journey, at most once per artist. Called as soon as the
   * "Is this you?" card shows, so most of it is done by the time they tap Yes. Their own
   * releases come from Apple in about a second; bands and older releases follow from MusicBrainz.
   */
  const prefetch = useCallback(
    (a: JourneyArtist) => {
      if (started.current.has(a.id)) return;
      started.current.add(a.id);
      const enrich = async (act: JourneyAct) => {
        if (!act.releases.length) return act;
        try {
          const res = await fetch("/api/music/journey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acts: [act] }) });
          return ((await res.json()) as { acts?: JourneyAct[] }).acts?.[0] ?? act;
        } catch {
          return act;
        }
      };
      // Each row loads only its own act. Apple's match is a row of its own, so a namesake on
      // MusicBrainz mustn't borrow its songs (every "Greigh" would look the same).
      const peer = a.id.startsWith("apple:") ? a : undefined;
      const bandcamp = a.id.startsWith("bc:") ? a : bandcampFor.current.get(a.id);
      const tasks: Promise<unknown>[] = [];
      if (bandcamp) {
        tasks.push(
          fetch(`/api/music/journey?id=${encodeURIComponent(bandcamp.id)}`)
            .then((r) => r.json() as Promise<{ acts?: JourneyAct[] }>)
            .then((body) => body.acts?.[0] && upsert(a.id, { ...body.acts[0], name: a.name }))
            .catch(() => {}),
        );
      }
      if (peer) {
        tasks.push(
          fetch(`/api/music/journey?id=${encodeURIComponent(peer.id)}`)
            .then((r) => r.json() as Promise<{ acts?: JourneyAct[] }>)
            .then((body) => body.acts?.[0] && upsert(a.id, { ...body.acts[0], name: a.name }))
            .catch(() => {}),
        );
      }
      if (a.id.startsWith("mb:")) {
        const enriching: Promise<unknown>[] = [];
        tasks.push(
          mbJourney(a.id.slice(3), { skipOwn: Boolean(peer), onAct: (act) => enriching.push(enrich(act).then((e) => upsert(a.id, e))) })
            .catch(() => null)
            .then(() => Promise.all(enriching)),
        );
      }
      Promise.allSettled(tasks).then(() => setLoads((all) => ({ ...all, [a.id]: { acts: all[a.id]?.acts ?? [], done: true } })));
    },
    [upsert],
  );

  const confirm = (a: JourneyArtist) => {
    setChosen(a);
    prefetch(a);
  };

  const load = chosen ? loads[chosen.id] : undefined;
  // Keep what can play on a profile; bands with known years stay too (they're part of the story).
  const acts = useMemo(() => (load?.acts ?? []).filter((x) => x.releases.some((r) => r.url) || (x.relation === "band" && x.startYear)), [load]);
  const loading = Boolean(chosen && !load?.done);

  // Each act starts ticked, with its newest playable releases up to a project's limit.
  useEffect(() => {
    const fresh = acts.filter((act) => !seen.current.has(`${act.name}:${act.releases.length}`));
    if (!fresh.length) return;
    // Work out what to tick first, then set it: a state updater can run twice, so it mustn't touch `seen`.
    const add: string[] = [];
    for (const act of fresh) {
      if (!seen.current.has(`act:${act.name}`)) add.push(`act:${act.name}`);
      seen.current.add(`act:${act.name}`);
      seen.current.add(`${act.name}:${act.releases.length}`);
      act.releases.filter((r) => r.url).slice(0, TRACKS_MAX).forEach((r) => add.push(r.id));
    }
    setPicked((s) => new Set([...s, ...add]));
  }, [acts]);

  const toggle = (key: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const chosenCount = useMemo(
    () => (acts ?? []).reduce((n, a) => n + (picked.has(`act:${a.name}`) ? Math.max(1, Math.min(TRACKS_MAX, a.releases.filter((r) => r.url && picked.has(r.id)).length)) : 0), 0),
    [acts, picked],
  );

  async function addAll() {
    setBusy(true);
    let added = 0;
    for (const act of acts) {
      if (!picked.has(`act:${act.name}`)) continue;
      const fresh: Track[] = act.releases
        .filter((r) => r.url && picked.has(r.id))
        .map((r) => ({ id: crypto.randomUUID(), provider: r.source === "bandcamp" ? "bandcamp" : "apple_music", url: r.url, title: r.title, thumb: r.artwork }));
      const existing = projects.find((p) => p.name.trim().toLowerCase() === act.name.toLowerCase());
      const years = act.releases.map((r) => r.year).filter((y): y is number => Boolean(y));
      const start = act.startYear ?? (years.length ? Math.min(...years) : thisYear());
      if (existing) {
        const known = new Set(existing.tracks.map((t) => t.url));
        const tracks = [...existing.tracks, ...fresh.filter((t) => !known.has(t.url))].slice(0, TRACKS_MAX);
        const res = await save({ name: existing.name, role: existing.role, startYear: Math.min(existing.startYear, act.startYear ?? existing.startYear), endYear: existing.endYear, tracks }, existing.id);
        if (!res.error) added++;
      } else {
        const startYear = start;
        const endYear = act.endYear && act.endYear >= startYear ? act.endYear : undefined;
        const res = await save({ name: act.name, role: act.role, startYear, endYear, tracks: fresh.slice(0, TRACKS_MAX) });
        if (!res.error) added++;
      }
    }
    setBusy(false);
    if (added) {
      toast(`Added ${added} ${added === 1 ? "project" : "projects"} to your journey`);
      router.push("/me");
    } else toast("Couldn't add those. Try again.");
  }

  // Everyone called that name, in one list: tap yours. No yes/no round per namesake.
  const matches = useMemo(() => (found.q === term ? found.artists : []), [found, term]);
  // Load the first few in the background so each row can show a song or two to tell them apart.
  useEffect(() => {
    if (!chosen) matches.slice(0, PREVIEW_ROWS).forEach(prefetch);
  }, [matches, chosen, prefetch]);
  const exhausted = found.q === term && term.length > 1 && !looking && !matches.length;

  return (
    <main className="pt-safe md:pt-6 px-5 md:px-0 pb-40 md:pb-16 flex flex-col gap-6 md:max-w-[560px] md:mx-auto">
      <div className="mt-2 flex flex-col gap-5">
        <BackButton href="/me/projects" />
        <div className="flex flex-col gap-2">
          <h1 className="headline text-display">{acts.length ? "We found your journey" : "Find your releases"}</h1>
          <p className="text-callout text-smoke leading-snug">
            {acts.length
              ? "Your releases by year, and the bands you were in. Tap anything that isn't yours to leave it out."
              : "Type the name you release under, or a band you were in. We'll lay out your releases by year."}
          </p>
        </div>
      </div>

      {!chosen && (
        <div className="flex flex-col gap-3">
          <label htmlFor="journey-name" className="sr-only">Artist or band name</label>
          <input
            id="journey-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Your artist or band name"
            autoFocus
            className="field-search h-[52px] px-5 text-body"
          />
          {matches.length > 0 ? (
            <div className="rise-in flex flex-col gap-2.5">
              <p className="text-footnote font-semibold uppercase tracking-[0.12em] text-gel-pink pt-1">
                {matches.length === 1 ? "Is this you?" : `${matches.length} found. Which one is you?`}
              </p>
              <ul className="flex flex-col gap-2">
                {matches.map((a) => (
                  <li key={a.id}>
                    <MatchRow artist={a} bandcamp={bandcampFor.current.get(a.id)} load={loads[a.id]} onPick={() => confirm(a)} />
                  </li>
                ))}
              </ul>
              {looking && <p className="text-footnote text-smoke px-1">Still looking for more…</p>}
              <Link href={`/me/projects?add=${encodeURIComponent(term)}`} className="self-center text-callout text-smoke underline underline-offset-4 decoration-paper/25 py-2">
                {matches.length === 1 ? "Not you? Add it yourself" : "None of these? Add it yourself"}
              </Link>
            </div>
          ) : looking ? (
            <p className="text-callout text-smoke">Looking for {term}…</p>
          ) : exhausted ? (
            <div className="rise-in flex flex-col gap-3 pt-1">
              <p className="text-callout text-smoke leading-snug">
                {`We couldn't find "${term}" on Apple Music, Bandcamp or MusicBrainz. Try another spelling, or add it yourself and paste a link or two.`}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <ButtonLink href={`/me/projects?add=${encodeURIComponent(term)}`} size="md" className="w-full px-0">
                  Add it yourself
                </ButtonLink>
                <Button variant="glass" size="md" onClick={() => { setName(""); document.getElementById("journey-name")?.focus(); }} className="w-full px-0">
                  Clear search
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {chosen && (
        <button type="button" onClick={() => setChosen(undefined)} className="-mt-2 self-start flex items-center gap-2.5 pl-1 pr-3.5 py-1 rounded-full bg-paper/6 border border-paper/10 text-footnote">
          <Cover src={chosen.image} size={26} round initial={chosen.name} />
          <span className="font-medium">{chosen.name}</span>
          <span className="text-smoke">Not you? Change</span>
        </button>
      )}

      {chosen && loading && !acts.length && (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <span aria-hidden="true" className="size-10 rounded-full border-2 border-paper/20 border-t-tungsten animate-spin" />
          <p className="text-callout">Looking through {chosen.name}&apos;s releases…</p>
        </div>
      )}

      {chosen && !loading && !acts.length && (
        <div className="flex flex-col gap-3">
          <p className="text-callout text-smoke">We couldn&apos;t find releases for {chosen.name}. Add a project yourself and paste a link or two.</p>
          <Button variant="glass" onClick={() => setChosen(undefined)} className="h-12">Try another name</Button>
        </div>
      )}

      {acts.length > 0 && (
        <div className="flex flex-col gap-7">
          {acts.map((act) => (
            <div key={act.name} className="rise-in">
              <ActBlock act={act} picked={picked} toggle={toggle} />
            </div>
          ))}
          {loading && chosen?.id.startsWith("mb:") && (
            <div className="flex items-center gap-3 p-3.5 rounded-tile border border-dashed border-paper/16 text-subhead text-smoke">
              <span aria-hidden="true" className="size-5 rounded-full border-2 border-paper/20 border-t-tungsten animate-spin shrink-0" />
              Finding the bands you were in and older releases…
            </div>
          )}
        </div>
      )}

      {acts.length > 0 && (
        <div className="fixed z-20 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[408px] bottom-[calc(max(env(safe-area-inset-bottom),16px)+74px)] md:bottom-6">
          <button
            type="button"
            onClick={addAll}
            disabled={busy || !ready || chosenCount === 0}
            className="press w-full h-[53px] rounded-full bg-paper text-ink text-body font-semibold shadow-float disabled:opacity-50"
          >
            {busy ? "Adding…" : `Add ${chosenCount} to my journey`}
          </button>
        </div>
      )}
    </main>
  );
}

function ActBlock({ act, picked, toggle }: { act: JourneyAct; picked: Set<string>; toggle: (key: string) => void }) {
  const on = picked.has(`act:${act.name}`);
  const years = act.startYear ? `${act.startYear} to ${act.endYear ?? "now"}` : undefined;
  // Only releases that can play here; live tapes and bootlegs without a link are just counted.
  const playable = act.releases.filter((r) => r.url);
  const others = act.releases.length - playable.length;
  const byYear = useMemo(() => {
    const groups = new Map<string, typeof act.releases>();
    for (const r of act.releases.filter((x) => x.url)) {
      const k = r.year ? String(r.year) : "Undated";
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    return [...groups.entries()];
  }, [act]);

  return (
    <section className="flex flex-col gap-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => toggle(`act:${act.name}`)}
        className={`flex items-center gap-3 p-3.5 rounded-tile text-left border transition ${act.relation === "band" ? "bg-gel-pink/8 border-gel-pink/25" : "bg-stage border-paper/10"}`}
      >
        <span className="flex-1 min-w-0 flex flex-col">
          {act.relation === "band" && <span className="text-caption font-semibold text-gel-pink">Band found</span>}
          <span className="text-body-lg font-semibold truncate">{act.name}</span>
          <span className="text-footnote text-smoke truncate">{[act.role, years, playable.length ? `${playable.length} ${playable.length === 1 ? "release" : "releases"}` : undefined].filter(Boolean).join(" · ")}</span>
        </span>
        <Pick on={on} />
      </button>

      {on && playable.length > 0 && (
        <div className="relative pl-5 flex flex-col">
          <span aria-hidden="true" className="absolute left-[5px] top-2 bottom-2 w-[1.5px] bg-gradient-to-b from-gel-pink to-gel-pink/10" />
          {byYear.map(([year, list]) => (
            <div key={year} className="flex flex-col">
              <span className="relative text-caption font-bold tracking-[0.04em] text-smoke mt-2 mb-1">
                <span aria-hidden="true" className="absolute -left-[19px] top-[3px] size-2 rounded-full bg-tungsten" />
                {year}
              </span>
              {list.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="checkbox"
                  aria-checked={picked.has(r.id)}
                  disabled={!r.url}
                  onClick={() => toggle(r.id)}
                  className={`flex items-center gap-3 py-1.5 text-left disabled:cursor-default transition-opacity ${PICK_STYLE !== "pill" && r.url && !picked.has(r.id) ? "opacity-40" : ""}`}
                >
                  <span className={`relative flex shrink-0 transition ${PICK_STYLE !== "pill" && r.url && !picked.has(r.id) ? "grayscale" : ""}`}>
                    <Cover src={r.artwork} size={44} />
                    {PICK_STYLE === "badge" && r.url && picked.has(r.id) && (
                      <span aria-hidden="true" className="absolute -right-1.5 -bottom-1.5 size-[18px] rounded-full bg-tungsten text-ink flex items-center justify-center ring-2 ring-ink">
                        <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6.5l2.5 2.5L10 3" /></svg>
                      </span>
                    )}
                  </span>
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className={`text-callout font-medium truncate ${r.url ? "" : "text-paper/60"}`}>{r.title}</span>
                    <span className="text-caption text-smoke truncate">{r.url ? `${r.type} · ${sourcesOf([r])}` : `${r.type} · no streaming link found`}</span>
                  </span>
                  {r.url && PICK_STYLE === "pill" && <Pick on={picked.has(r.id)} />}
                </button>
              ))}
            </div>
          ))}
          {others > 0 && <p className="text-caption text-smoke pt-2">Plus {others} more without a streaming link, like live tapes. You can paste links for those yourself.</p>}
          {act.releases.filter((r) => r.url && picked.has(r.id)).length > TRACKS_MAX && (
            <p className="text-caption text-smoke pt-2">A project shows up to {TRACKS_MAX} releases. We&apos;ll add the first {TRACKS_MAX} you ticked.</p>
          )}
        </div>
      )}
    </section>
  );
}

/** "Apple Music and Bandcamp": every service these releases are on, Apple first. */
function sourcesOf(list: JourneyRelease[]) {
  const set = new Set(list.flatMap((r) => [r.source ?? "apple", ...(r.also ?? [])]));
  const names = (["apple", "bandcamp"] as const).filter((s) => set.has(s)).map((s) => SOURCE_LABEL[s]);
  return names.join(" and ");
}

/**
 * One act in the list: photo, name, where they're from, where we found them, and their latest
 * songs once those load, which is usually what tells two acts with one name apart.
 */
function MatchRow({ artist, bandcamp, load, onPick }: { artist: JourneyArtist; bandcamp?: JourneyArtist; load?: Load; onPick: () => void }) {
  const own = load?.acts.find((x) => x.relation === "self") ?? load?.acts[0];
  // Newest first; titles alone are enough to recognise your own songs.
  const songs = (own?.releases ?? []).slice(0, 2).map((r) => r.title);
  const bands = (load?.acts ?? []).filter((x) => x.relation === "band").map((x) => x.name).slice(0, 2);
  const preview = songs.length ? songs.join(", ") : bands.length ? `Played in ${bands.join(", ")}` : load?.done ? undefined : "…";
  const where = [artist.kind === "group" ? "Band" : "Artist", bandcamp?.hint ?? artist.hint, artist.since && `since ${artist.since}`].filter(Boolean).join(" · ");
  return (
    <button type="button" onClick={onPick} className="press w-full flex items-center gap-3.5 p-3 rounded-tile bg-stage border border-paper/10 text-left hover:border-paper/25 transition">
      <Cover src={artist.image ?? bandcamp?.image} size={60} round initial={artist.name} />
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-body-lg font-semibold leading-tight truncate">{artist.name}</span>
        <span className="text-footnote text-smoke truncate">{where}</span>
        {preview && <span className="text-footnote text-paper/80 truncate">{preview === "…" ? <span className="text-smoke">Loading songs…</span> : preview}</span>}
        <FoundOn artist={artist} withBandcamp={Boolean(bandcamp)} />
      </span>
      <svg aria-hidden="true" width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-paper/40 shrink-0"><path d="M1 1l6 6-6 6" /></svg>
    </button>
  );
}

/** Where we found this act, so a small act can tell its own card from a namesake's. */
function FoundOn({ artist, withBandcamp }: { artist: JourneyArtist; withBandcamp: boolean }) {
  const where = [
    artist.id.startsWith("apple:") && "Apple Music",
    (artist.id.startsWith("bc:") || withBandcamp) && "Bandcamp",
    artist.id.startsWith("mb:") && "MusicBrainz",
  ].filter(Boolean) as string[];
  if (!where.length) return null;
  return (
    <span className="flex items-center gap-1 flex-wrap pt-1">
      {where.map((w) => (
        <span key={w} className="text-caption font-medium text-paper/75 px-2 py-px rounded-full bg-paper/8">{w}</span>
      ))}
    </span>
  );
}

/** "fade": picked rows in full colour, the rest dimmed. "pill": Added / Add. "badge": a small mark on the artwork. */
const PICK_STYLE: "fade" | "pill" | "badge" = "fade";

/** Whether an act is in: a quiet "Added" / "Add" pill, not a checkbox. */
function Pick({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`shrink-0 h-7 px-3 rounded-full text-footnote font-semibold flex items-center transition ${on ? "bg-tungsten/15 text-tungsten" : "border border-paper/25 text-paper/80"}`}>
      {on ? "Added" : "Add"}
    </span>
  );
}
