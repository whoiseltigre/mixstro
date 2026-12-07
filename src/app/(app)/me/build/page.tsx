"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArtistAvatar } from "@/components/artist-avatar";
import { Cover } from "@/components/player";
import { SharePage } from "@/components/share-page";
import { BackButton, Button, ButtonLink, cx } from "@/components/ui";
import { useMyExtras } from "@/lib/extras-store";
import type { JourneyAct } from "@/lib/journey-types";
import { loadJourneyByName } from "@/lib/journey-loader";
import { type Artist, saveProfile, savePhoto, useDraft } from "@/lib/onboarding";
import { shrinkPhoto } from "@/lib/photo";
import { parseClip } from "@/lib/clips";
import type { FoundProfile, FoundSong } from "@/lib/profile-finder";
import { TRACKS_MAX, thisYear, type Track } from "@/lib/projects";
import { useMyProjects } from "@/lib/projects-store";
import { TalkProfile, type Heard } from "./talk";

/**
 * "Build my profile": paste one link (or type your name, or talk for a minute) and the whole
 * profile comes back filled in: photo, songs, bands with years, influences and a highlight. One
 * review screen to keep or drop each part, then it all saves at once. See lib/profile-finder.ts.
 */

const CLIPS_MAX = 6;
const INFLUENCES_MAX = 10;
const PLATFORMS = ["YouTube", "SoundCloud", "Bandcamp", "Spotify", "Apple Music", "Linktree"];

type Stage = "find" | "talk" | "review" | "saving" | "done";
type Kept = { photo: boolean; songs: Set<string>; acts: Set<string>; influences: Set<string>; highlight: boolean };

export default function BuildProfile() {
  const { draft, update, ready } = useDraft();
  const projects = useMyProjects();
  const extras = useMyExtras();
  const [stage, setStage] = useState<Stage>("find");
  const [q, setQ] = useState("");
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState<string>();
  const [found, setFound] = useState<FoundProfile | null>(null);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [acts, setActs] = useState<JourneyAct[]>([]);
  const [actsDone, setActsDone] = useState(false);
  const [similar, setSimilar] = useState<Artist[]>([]);
  const [kept, setKept] = useState<Kept>({ photo: false, songs: new Set(), acts: new Set(), influences: new Set(), highlight: true });
  const [savedCount, setSavedCount] = useState(0);
  const [origin, setOrigin] = useState("");
  const journeyCtrl = useRef<AbortController | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => () => journeyCtrl.current?.abort(), []);

  const name = found?.name ?? heard?.name ?? "";
  const haveClips = draft.clips.filter((c) => c.kind === "clip");
  const haveClipIds = useMemo(() => new Set(haveClips.map((c) => parseClip(c.value)?.id)), [haveClips]);
  const haveProjects = useMemo(() => new Set(projects.projects.map((p) => p.name.trim().toLowerCase())), [projects.projects]);
  const haveInfluences = useMemo(() => new Set(draft.influences.map((a) => a.id)), [draft.influences]);

  // Songs you don't have yet, and how many still fit.
  const songs = useMemo(() => (found?.songs ?? []).filter((s) => !haveClipIds.has(parseClip(s.url)?.id)), [found, haveClipIds]);
  const room = Math.max(0, CLIPS_MAX - haveClips.length);
  const newActs = useMemo(() => acts.filter((a) => !haveProjects.has(a.name.trim().toLowerCase())), [acts, haveProjects]);
  const influences = useMemo(() => similar.filter((a) => !haveInfluences.has(a.id)).slice(0, Math.max(0, INFLUENCES_MAX - draft.influences.length)), [similar, haveInfluences, draft.influences.length]);
  const highlight = useMemo(() => {
    const own = acts.find((a) => a.relation === "self") ?? acts[0];
    const latest = own?.releases.find((r) => r.year);
    if (!latest || extras.highlights.some((h) => h.title.toLowerCase().includes(latest.title.toLowerCase()))) return undefined;
    return { title: `${own.name}, “${latest.title}”${latest.type && latest.type !== "Release" ? ` ${latest.type}` : ""}`, year: latest.year, url: latest.url };
  }, [acts, extras.highlights]);

  /** Bands and releases (MusicBrainz + Apple) and "sounds like" for a name, filled in as they arrive. */
  function lookAround(who: string, extraActs: JourneyAct[] = []) {
    journeyCtrl.current?.abort();
    const ctrl = new AbortController();
    journeyCtrl.current = ctrl;
    setActs(extraActs);
    setActsDone(false);
    setKept((k) => ({ ...k, acts: new Set(extraActs.map((a) => a.name)) }));
    if (!who) {
      setActsDone(true);
      return;
    }
    loadJourneyByName(
      who,
      (act) => {
        setActs((list) => {
          const same = list.find((x) => x.name.toLowerCase() === act.name.toLowerCase());
          const merged = same ? { ...same, ...act, startYear: act.startYear ?? same.startYear, endYear: act.endYear ?? same.endYear, releases: act.releases.length ? act.releases : same.releases } : act;
          return [...list.filter((x) => x !== same), merged].sort((a, b) => (a.relation === "self" ? -1 : b.relation === "self" ? 1 : (b.startYear ?? 0) - (a.startYear ?? 0)));
        });
        setKept((k) => ({ ...k, acts: new Set([...k.acts, act.name]) }));
      },
      ctrl.signal,
    ).finally(() => !ctrl.signal.aborted && setActsDone(true));
    fetch(`/api/artists/related?name=${encodeURIComponent(who)}`, { signal: ctrl.signal })
      .then((r) => r.json() as Promise<{ artists?: Artist[] }>)
      .then((body) => {
        const list = (body.artists ?? []).slice(0, 6);
        setSimilar((cur) => {
          const ids = new Set(cur.map((a) => a.id));
          return [...cur, ...list.filter((a) => !ids.has(a.id))];
        });
        // Suggested influences start ticked only when you have few of your own.
        if (draft.influences.length < 3) setKept((k) => ({ ...k, influences: new Set([...k.influences, ...list.map((a) => a.id)]) }));
      })
      .catch(() => {});
  }

  async function find(e?: React.FormEvent) {
    e?.preventDefault();
    const term = q.trim();
    if (term.length < 2 || looking) return;
    setLooking(true);
    setError(undefined);
    setFound(null);
    try {
      const res = await fetch(`/api/profile/find?q=${encodeURIComponent(term)}`);
      if (res.status === 429) throw new Error("busy");
      const body = (await res.json()) as { profile: FoundProfile | null };
      if (!body.profile) setError("We couldn't find you from that. Try another link, like your YouTube channel or Linktree, or type the name you release under.");
      else {
        setFound(body.profile);
        setSimilar([]);
        lookAround(body.profile.name);
      }
    } catch {
      setError("That didn't work. Check your connection and try again.");
    }
    setLooking(false);
  }

  // When the found songs land, tick the ones that fit; tick the photo only if you have none.
  useEffect(() => {
    if (!found) return;
    setKept((k) => ({ ...k, photo: Boolean(found.photo) && !draft.avatarUrl, songs: new Set(songs.slice(0, room).map((s) => s.url)) }));
    // Only when a new result arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found]);

  function fromTalk(h: Heard) {
    setHeard(h);
    setFound(null);
    setSimilar(h.influences);
    setKept((k) => ({ ...k, photo: false, songs: new Set(), influences: new Set(h.influences.map((a) => a.id)) }));
    const bands: JourneyAct[] = h.bands.map((b) => ({ name: b.name, relation: "band", role: b.role, startYear: b.startYear, endYear: b.endYear, releases: [] }));
    // If they named the name they release under, look it up like a pasted link would.
    lookAround(h.name ?? "", bands);
    setStage("review");
  }

  const toggle = (key: keyof Omit<Kept, "photo" | "highlight">, id: string) =>
    setKept((k) => {
      const next = new Set(k[key]);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...k, [key]: next };
    });

  const pickedSongs = songs.filter((s) => kept.songs.has(s.url));
  const tooMany = pickedSongs.length > room;
  const pickedActs = newActs.filter((a) => kept.acts.has(a.name));
  const pickedInfluences = influences.filter((a) => kept.influences.has(a.id));
  const keepPhoto = kept.photo && Boolean(found?.photo);
  const keepHighlight = kept.highlight && Boolean(highlight);
  const keepInstruments = Boolean(heard?.instruments.length) && !draft.instruments.length;
  const total = (keepPhoto ? 1 : 0) + Math.min(pickedSongs.length, room) + pickedActs.length + pickedInfluences.length + (keepHighlight ? 1 : 0) + (keepInstruments ? 1 : 0);

  async function publish() {
    setStage("saving");
    setError(undefined);
    let saved = 0;
    let avatarUrl = draft.avatarUrl;
    if (keepPhoto && found?.photo) {
      try {
        const res = await fetch(`/api/profile/photo?url=${encodeURIComponent(found.photo)}`);
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await shrinkPhoto(new File([blob], "photo", { type: blob.type }));
          const r = await savePhoto(dataUrl);
          if (r.url) {
            avatarUrl = r.url;
            saved++;
          }
        }
      } catch {
        // The rest still saves; the photo can be added by hand.
      }
    }

    const clips = [...draft.clips, ...pickedSongs.slice(0, room).map((s) => ({ kind: "clip" as const, value: parseClip(s.url)?.url ?? s.url }))];
    const nextInfluences = [...draft.influences, ...pickedInfluences].slice(0, INFLUENCES_MAX);
    const instruments = keepInstruments ? heard!.instruments : draft.instruments;
    const next = { ...draft, avatarUrl, clips, influences: nextInfluences, instruments, mainInstrument: draft.mainInstrument ?? instruments[0] };
    const changedProfile = clips.length !== draft.clips.length || nextInfluences.length !== draft.influences.length || keepInstruments;
    if (changedProfile) {
      const r = await saveProfile(next);
      if (r.error) {
        setError(r.error);
        setStage("review");
        return;
      }
      update({ avatarUrl, clips, influences: nextInfluences, instruments, mainInstrument: next.mainInstrument });
      saved += clips.length - draft.clips.length + (nextInfluences.length - draft.influences.length) + (keepInstruments ? 1 : 0);
    } else if (avatarUrl !== draft.avatarUrl) update({ avatarUrl });

    for (const act of pickedActs) {
      const tracks: Track[] = act.releases
        .filter((r) => r.url)
        .slice(0, TRACKS_MAX)
        .map((r) => ({ id: crypto.randomUUID(), provider: "apple_music", url: r.url!, title: r.title, thumb: r.artwork }));
      const years = act.releases.map((r) => r.year).filter((y): y is number => Boolean(y));
      const startYear = act.startYear ?? (years.length ? Math.min(...years) : thisYear());
      const endYear = act.endYear && act.endYear >= startYear ? act.endYear : undefined;
      const r = await projects.save({ name: act.name, role: act.role, startYear, endYear, tracks });
      if (!r.error) saved++;
    }

    if (keepHighlight && highlight && highlight.url?.startsWith("https://")) {
      const r = await extras.saveHighlight({ kind: "release", title: highlight.title, year: highlight.year, url: highlight.url });
      if (!r.error) saved++;
    } else if (keepHighlight && highlight) {
      const r = await extras.saveHighlight({ kind: "release", title: highlight.title, year: highlight.year });
      if (!r.error) saved++;
    }

    setSavedCount(saved);
    setStage("done");
  }

  if (!ready) return null;

  if (stage === "talk") return <TalkProfile onBack={() => setStage("find")} onHeard={fromTalk} />;

  if (stage === "done") {
    const url = `${origin}/@${draft.username}`;
    return (
      <main className="min-h-dvh md:min-h-[calc(100dvh-88px)] px-5 md:px-0 pt-safe pb-tabbar md:pb-16 flex flex-col justify-center gap-6 md:max-w-[480px] md:mx-auto text-center">
        <div className="rise-in flex flex-col items-center gap-5">
          <span className="size-[120px] rounded-full p-[3px] flex" style={{ background: "conic-gradient(var(--color-gel-peach), var(--color-gel-pink), var(--color-gel-peach))" }}>
            <Cover src={draft.avatarUrl} size={114} round className="border-[3px] border-ink" />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="headline text-display">Your profile is ready</h1>
            <p className="text-callout text-smoke text-pretty">
              {savedCount ? `We added ${savedCount} ${savedCount === 1 ? "thing" : "things"} to it. ` : ""}Send it to a band you want to join, a venue, or your group chat.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          {origin && <SharePage username={draft.username} firstName={draft.firstName} mine url={url} variant="solid" label="Share my profile" />}
          <ButtonLink href={`/@${draft.username}`} variant="glass">
            See my page
          </ButtonLink>
        </div>
      </main>
    );
  }

  if (stage === "review" || stage === "saving") {
    const saving = stage === "saving";
    return (
      <main className="pt-safe md:pt-6 px-5 md:px-0 pb-44 md:pb-24 flex flex-col gap-5 md:max-w-[560px] md:mx-auto">
        <div className="mt-2 flex flex-col gap-5">
          <BackButton onClick={() => setStage(heard && !found ? "talk" : "find")} />
          <div className="flex flex-col gap-2">
            <h1 className="headline text-display">Here&apos;s your profile. Keep what&apos;s right.</h1>
            <p className="text-callout text-smoke leading-snug">Everything below is filled in for you. Untick anything that isn&apos;t you, then save it all at once.</p>
          </div>
        </div>

        {found?.photo && (
          <Section title="Photo" note={draft.avatarUrl ? "Replaces the photo you have now" : undefined} on={kept.photo} onToggle={() => setKept((k) => ({ ...k, photo: !k.photo }))}>
            <Cover src={found.photo} size={72} round />
          </Section>
        )}

        {keepInstruments && heard ? (
          <Section title="What you play" on>
            <p className="text-callout">{heard.instruments.join(", ")}</p>
          </Section>
        ) : null}

        {songs.length > 0 && (
          <Section title={`Songs and videos · ${pickedSongs.length}`} note={tooMany ? `Your profile shows up to ${CLIPS_MAX}. We'll add the first ${room}.` : room === 0 ? `Your profile already has ${CLIPS_MAX}. Remove one to add more.` : undefined}>
            <div className="hscroll flex gap-2.5 -mx-4 px-4">
              {songs.map((s) => (
                <SongPick key={s.url} song={s} on={kept.songs.has(s.url)} onToggle={() => toggle("songs", s.url)} />
              ))}
            </div>
          </Section>
        )}

        <Section title={`Bands and projects · ${pickedActs.length}`}>
          {newActs.length > 0 ? (
            <div className="flex flex-col">
              {newActs.map((a) => (
                <PickRow
                  key={a.name}
                  on={kept.acts.has(a.name)}
                  onToggle={() => toggle("acts", a.name)}
                  art={a.releases.find((r) => r.artwork)?.artwork}
                  title={a.name}
                  sub={[a.relation === "self" ? "Your own releases" : a.role, a.startYear && `${a.startYear} to ${a.endYear ?? "now"}`, a.releases.filter((r) => r.url).length ? `${Math.min(TRACKS_MAX, a.releases.filter((r) => r.url).length)} releases` : undefined].filter(Boolean).join(" · ")}
                />
              ))}
            </div>
          ) : actsDone ? (
            <p className="text-footnote text-smoke">No bands found under {name || "that name"}. You can add them yourself later.</p>
          ) : null}
          {!actsDone && (
            <p className="flex items-center gap-2.5 text-footnote text-smoke pt-1">
              <span aria-hidden="true" className="size-4 rounded-full border-2 border-paper/20 border-t-paper animate-spin shrink-0" />
              Looking for the bands you were in and your releases…
            </p>
          )}
        </Section>

        {influences.length > 0 && (
          <Section title={`Influences · ${pickedInfluences.length}`} note={heard ? "From what you said" : `Artists who sound like ${name}`}>
            <div className="flex flex-wrap gap-2">
              {influences.map((a) => {
                const on = kept.influences.has(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle("influences", a.id)}
                    className={cx("press min-h-11 pl-1.5 pr-3.5 rounded-full flex items-center gap-2 border text-callout font-medium transition", on ? "bg-paper text-ink border-paper" : "border-paper/20 text-paper/80")}
                  >
                    <ArtistAvatar artist={a} size={32} />
                    {a.name}
                  </button>
                );
              })}
            </div>
          </Section>
        )}

        {highlight && (
          <Section title="Highlight" on={kept.highlight} onToggle={() => setKept((k) => ({ ...k, highlight: !k.highlight }))}>
            <p className="text-callout">
              {highlight.title}
              {highlight.year ? <span className="text-smoke">, {highlight.year}</span> : null}
            </p>
          </Section>
        )}

        {error && (
          <p role="alert" className="text-footnote text-danger-soft">
            {error}
          </p>
        )}

        <div className="fixed z-20 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[408px] bottom-[calc(max(env(safe-area-inset-bottom),16px)+74px)] md:bottom-6">
          <Button onClick={publish} disabled={saving || total === 0 || !projects.ready || !extras.ready} className="shadow-float">
            {saving ? "Saving your profile…" : total ? `Save ${total} ${total === 1 ? "thing" : "things"} to my profile` : "Nothing picked yet"}
          </Button>
        </div>
      </main>
    );
  }

  // Find
  return (
    <main className="pt-safe md:pt-6 px-5 md:px-0 pb-44 md:pb-24 flex flex-col gap-6 md:max-w-[560px] md:mx-auto relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-10 h-64 -z-10 opacity-40" style={{ background: "radial-gradient(60% 100% at 50% 0%, var(--color-gel-pink), transparent)" }} />
      <div className="mt-2 flex flex-col gap-5">
        <BackButton href="/me" />
        <div className="flex flex-col gap-2">
          <h1 className="headline text-display">Let&apos;s fill in your profile for you</h1>
          <p className="text-callout text-smoke leading-snug">Paste a link you already have, or type the name you release under. We&apos;ll find your music, bands and photo, and you check it before anything saves.</p>
        </div>
      </div>

      <form onSubmit={find} className="flex flex-col gap-3">
        <label htmlFor="build-q" className="sr-only">
          A link to your music, or your artist name
        </label>
        <input
          id="build-q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setError(undefined);
          }}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="search"
          placeholder="Your YouTube, Linktree or artist name"
          className="field h-[52px] px-4 text-body"
        />
        <div className="flex flex-wrap gap-1.5" aria-label="Links that work">
          {PLATFORMS.map((p) => (
            <span key={p} className="text-caption text-smoke px-2.5 py-1 rounded-full bg-paper/6">
              {p}
            </span>
          ))}
        </div>
        {!found && (
          <Button type="submit" disabled={q.trim().length < 2 || looking}>
            {looking ? "Looking for you…" : "Find me"}
          </Button>
        )}
        {error && (
          <p role="alert" className="text-footnote text-danger-soft px-1">
            {error}
          </p>
        )}
      </form>

      {looking && (
        <p className="flex items-center gap-3 text-footnote text-smoke">
          <span aria-hidden="true" className="size-5 rounded-full border-2 border-paper/20 border-t-paper animate-spin shrink-0" />
          Checking YouTube, Apple Music, SoundCloud, Spotify and Bandcamp…
        </p>
      )}

      {found && !looking && (
        <section className="rise-in flex flex-col gap-3" aria-labelledby="found-title">
          <h2 id="found-title" className="text-footnote font-semibold text-smoke">
            Found you in {found.sources.length} {found.sources.length === 1 ? "place" : "places"}
          </h2>
          <div className="flex flex-col gap-2">
            {found.sources.map((s, i) => (
              <div key={`${s.provider}-${i}`} className="flex items-center gap-3 p-3 rounded-tile bg-stage border border-paper/8">
                <SourceMark provider={s.provider} />
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-callout font-semibold truncate">{s.label}</span>
                  <span className="text-footnote text-smoke truncate">{s.detail}</span>
                </span>
                <span aria-hidden="true" className="size-6 rounded-full bg-paper text-ink flex items-center justify-center shrink-0">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 6.5l2.5 2.5L10 3" />
                  </svg>
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <Button onClick={() => setStage("review")}>Build my profile</Button>
            <button type="button" onClick={() => { setFound(null); setQ(""); }} className="h-11 text-subhead font-medium text-smoke hover:text-paper">
              That&apos;s not me
            </button>
          </div>
        </section>
      )}

      {!found && !looking && (
        <div className="flex flex-col gap-3 pt-2">
          <div className="flex items-center gap-3 text-caption text-smoke/70" aria-hidden="true">
            <span className="flex-1 h-px bg-paper/10" />
            or
            <span className="flex-1 h-px bg-paper/10" />
          </div>
          <button type="button" onClick={() => setStage("talk")} className="press-card flex items-center gap-3.5 p-4 rounded-card-lg border border-dashed border-paper/25 text-left transition hover:border-paper/50">
            <span className="size-12 rounded-field flex items-center justify-center shrink-0 bg-gel-pink/15 text-gel-pink">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0014 0M12 18v3" />
              </svg>
            </span>
            <span className="flex-1 flex flex-col gap-0.5">
              <span className="text-callout font-semibold">Nothing online yet? Talk it instead</span>
              <span className="text-footnote text-smoke leading-snug">Tell us about your playing for a minute and we&apos;ll write it up.</span>
            </span>
          </button>
          <Link href="/me" className="h-11 flex items-center justify-center text-subhead font-medium text-smoke hover:text-paper">
            I&apos;ll fill it in myself
          </Link>
        </div>
      )}
    </main>
  );
}

function Section({ title, note, on, onToggle, children }: { title: string; note?: string; on?: boolean; onToggle?: () => void; children: React.ReactNode }) {
  return (
    <section className={cx("p-4 rounded-card-lg bg-stage border border-paper/8 flex flex-col gap-3 transition", on === false && "opacity-60")}>
      <div className="flex items-center gap-3">
        <span className="flex-1 min-w-0 flex flex-col">
          <h2 className="text-body font-semibold">{title}</h2>
          {note && <span className="text-footnote text-smoke">{note}</span>}
        </span>
        {onToggle && (
          <button type="button" onClick={onToggle} aria-pressed={on} className={cx("press h-11 px-4 rounded-full text-subhead font-semibold transition", on ? "bg-paper text-ink" : "border border-paper/25 text-paper/80")}>
            {on ? "Keep" : "Skip"}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function SongPick({ song, on, onToggle }: { song: FoundSong; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onToggle} className="w-[112px] shrink-0 flex flex-col gap-1.5 text-left">
      <span className="relative flex">
        <Cover src={song.thumb} size={112} className={cx("transition", !on && "opacity-40")} />
        <span aria-hidden="true" className={cx("absolute top-1.5 right-1.5 size-6 rounded-full flex items-center justify-center", on ? "bg-paper text-ink" : "glass")}>
          {on && (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 6.5l2.5 2.5L10 3" />
            </svg>
          )}
        </span>
      </span>
      <span className="text-footnote font-medium leading-tight line-clamp-2">{song.title}</span>
      <span className="text-caption text-smoke">{song.source}</span>
    </button>
  );
}

function PickRow({ on, onToggle, art, title, sub }: { on: boolean; onToggle: () => void; art?: string; title: string; sub: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onToggle} className="flex items-center gap-3 py-2 text-left">
      <Cover src={art} size={48} />
      <span className="flex-1 min-w-0 flex flex-col">
        <span className={cx("text-callout font-semibold truncate", !on && "text-paper/60")}>{title}</span>
        {sub && <span className="text-footnote text-smoke truncate">{sub}</span>}
      </span>
      <span aria-hidden="true" className={cx("size-6 rounded-full flex items-center justify-center shrink-0 transition", on ? "bg-paper text-ink" : "border-[1.5px] border-paper/30")}>
        {on && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 6.5l2.5 2.5L10 3" />
          </svg>
        )}
      </span>
    </button>
  );
}

const MARK: Record<string, { text: string; bg: string }> = {
  youtube: { text: "YT", bg: "bg-riser" },
  apple_music: { text: "AM", bg: "bg-riser" },
  soundcloud: { text: "SC", bg: "bg-riser" },
  spotify: { text: "SP", bg: "bg-riser" },
  bandcamp: { text: "BC", bg: "bg-riser" },
  linktree: { text: "LT", bg: "bg-riser" },
};

function SourceMark({ provider }: { provider: string }) {
  const m = MARK[provider] ?? { text: "♪", bg: "bg-riser" };
  return <span className={cx("size-10 rounded-control flex items-center justify-center text-caption font-bold text-paper shrink-0", m.bg)}>{m.text}</span>;
}
