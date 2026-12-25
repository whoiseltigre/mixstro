"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArtistAvatar } from "@/components/artist-avatar";
import { StepFooter, StepHeader, StepTitle } from "@/components/step-header";
import { Button, CheckIcon } from "@/components/ui";
import { searchArtists } from "@/lib/artists";
import { type Artist, type Draft, STEP_GLOW, saveProfile, stepNav, useDraft } from "@/lib/onboarding";
import { haptic } from "@/lib/haptics";

import { Icon } from "@/components/icon";
// A signup step ("Who do you sound like?"), and also reachable from the Profile tab (?from=profile).
const GLOW = STEP_GLOW.influences;
// One artist is enough to start: more picks help, but they shouldn't stand between you and the next step.
const MIN = 1;
const MAX = 10;

export default function Influences() {
  const router = useRouter();
  // Where this was opened from: Profile ("profile"), the card on Home ("home"), or sign-up ("").
  const [from, setFrom] = useState<string>();
  useEffect(() => setFrom(new URLSearchParams(location.search).get("from") ?? ""), []);
  const fromProfile = from === "profile";
  const signup = from === "";
  const { draft, update } = useDraft();
  const nav = stepNav("influences", draft);
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  // The last sign-up step moves on (the next screen saves everything, picks or not). Opened from
  // Profile or the card on Home, it saves straight away.
  async function save() {
    if (signup) return router.push(nav.next);
    setSaving(true);
    const r = await saveProfile(draft);
    setSaving(false);
    if (r.error) return setError(r.error);
    router.push(fromProfile ? "/me" : "/discover");
  }

  const picked = draft.influences;
  const pickedIds = new Set(picked.map((a) => a.id));
  const search = useArtistSearch(q);
  const results = search.artists.filter((a) => !pickedIds.has(a.id));
  // Spotify-style: every artist you pick brings in a row of artists like them, newest first.
  const [groups, setGroups] = useState<{ from: Artist; artists: Artist[] }[]>([]);
  const asked = useRef(new Set<string>());
  const pickedRef = useRef<string[]>([]);
  pickedRef.current = picked.map((p) => p.id);

  const loadSimilar = useCallback(async (a: Artist) => {
    if (asked.current.has(a.id)) return;
    asked.current.add(a.id);
    try {
      const res = await fetch(`/api/artists/related?name=${encodeURIComponent(a.name)}`);
      const body = (await res.json()) as { artists?: Artist[] };
      const all = body.artists ?? [];
      setGroups((g) => {
        const rest = g.filter((x) => x.from.id !== a.id);
        // Each artist shows up once: skip ones already in another row or already picked.
        const shown = new Set([...rest.flatMap((x) => x.artists.map((y) => y.id)), ...pickedRef.current]);
        const artists = all.filter((x) => !shown.has(x.id)).slice(0, 9);
        return artists.length ? [{ from: a, artists }, ...rest].slice(0, 4) : g;
      });
    } catch {
      // No suggestions this time: search still works.
    }
  }, []);

  // Coming back to this step: bring back suggestions for your latest picks.
  useEffect(() => {
    picked.slice(-2).forEach((a) => loadSimilar(a));
    // Only once the saved picks have loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked.length > 0, loadSimilar]);

  function flip(a: Artist) {
    try {
      haptic("select");
    } catch {}
    if (pickedIds.has(a.id)) {
      const rest = picked.filter((p) => p.id !== a.id);
      update({ influences: rest });
      // Removing a pick takes its "Because you picked" row with it (and re-picking brings it back),
      // and your latest remaining picks fill in with their own rows.
      setGroups((g) => g.filter((x) => x.from.id !== a.id));
      asked.current.delete(a.id);
      rest.slice(-2).forEach((r) => loadSimilar(r));
    } else if (picked.length < MAX) {
      update({ influences: [...picked, a] });
      loadSimilar(a);
    }
  }

  function add(a: Artist) {
    if (!pickedIds.has(a.id)) flip(a);
    setQ("");
  }

  return (
    <main className="min-h-dvh flex flex-col isolate">
      {signup ? <StepHeader step={nav.number} total={nav.total} back={nav.back} next={nav.next} glow={GLOW} /> : <StepHeader back={fromProfile ? "/me" : "/discover"} glow={GLOW} />}
      <StepTitle
        eyebrow="Your influences"
        color={GLOW}
        title={draft.signupAs === "band" && draft.band?.name ? `Who does ${draft.band.name} sound like?` : "Who inspires you?"}
        sub={
          draft.signupAs === "band"
            ? "The artists your band gets compared to, or wants to be. We'll introduce you to musicians who love them too."
            : "The artists you grew up on, play like, or can't stop playing. We'll introduce you to musicians who love them too."
        }
      />
      <div className="px-5 pt-6 flex flex-col gap-6">
        <div className="relative z-10">
          <label htmlFor="artist-search" className="sr-only">Search artists</label>
          <input
            id="artist-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search any artist or band"
            autoComplete="off"
            className="field h-[52px] w-full pl-11 pr-3 text-body focus:border-[var(--glow)]"
            style={{ "--glow": GLOW } as React.CSSProperties}
          />
          <Icon name="magnifying-glass" size={18} className="absolute left-4 top-[17px] text-smoke" />
          {/* Searching and nothing to show yet: placeholder rows, so the list doesn't pop in from nothing. */}
          {search.loading && results.length === 0 && (
            <ul aria-busy="true" aria-label="Searching artists" className="absolute left-0 right-0 top-[58px] glass !bg-[rgb(26_24_22/0.92)] rounded-2xl p-1.5 flex flex-col shadow-[0_20px_50px_-10px_rgb(0_0_0/0.8)]">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-3 p-2">
                  <span className="size-10 rounded-full bg-paper/8 skeleton-shimmer shrink-0" />
                  <span className="h-3.5 rounded-full bg-paper/8 skeleton-shimmer" style={{ width: `${46 - i * 9}%` }} />
                </li>
              ))}
            </ul>
          )}
          {results.length > 0 && (
            <ul className="absolute left-0 right-0 top-[58px] glass !bg-[rgb(26_24_22/0.92)] rounded-2xl p-1.5 flex flex-col shadow-[0_20px_50px_-10px_rgb(0_0_0/0.8)]">
              {results.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => add(a)} className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-paper/5 text-left">
                    <ArtistAvatar artist={a} size={40} />
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-callout truncate">{a.name}</span>
                      {/* How big they are, so the real artist stands out from uploads with a similar name. */}
                      {fansLabel(a) && <span className="text-caption text-smoke">{fansLabel(a)}</span>}
                    </span>
                    <span className="text-footnote text-smoke pr-1">Add</span>
                  </button>
                </li>
              ))}
              {/* Musicians often search for their own band first: one line to claim it instead. */}
              {draft.signupAs !== "band" && q.trim().length > 1 && (
                <li className="border-t border-paper/8 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const typed = q.trim();
                      const name = results.find((a) => a.name.toLowerCase() === typed.toLowerCase())?.name ?? typed;
                      update({ band: { ...draft.band, name, since: draft.band?.since ?? new Date().getFullYear() } });
                      setQ("");
                    }}
                    className="w-full p-2.5 rounded-xl hover:bg-paper/5 text-left text-subhead text-smoke"
                  >
                    &ldquo;<span className="text-paper">{q.trim()}</span>&rdquo; is my band
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>

        {draft.band && draft.signupAs !== "band" && <OwnBand draft={draft} update={update} />}

        {picked.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-footnote font-medium text-smoke">
              Your picks <span className="tabular-nums">· {picked.length}</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {picked.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => flip(a)}
                  aria-label={`Remove ${a.name}`}
                  className="press rise-in h-11 pl-1 pr-3 rounded-full inline-flex items-center gap-2 text-subhead border-[1.5px]"
                  style={{ borderColor: GLOW, background: `color-mix(in srgb, ${GLOW} 14%, var(--color-stage))` }}
                >
                  <ArtistAvatar artist={a} size={30} />
                  <span className="max-w-[140px] truncate">{a.name}</span>
                  <span aria-hidden="true" className="text-smoke text-body leading-none">×</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {groups.filter((g) => pickedIds.has(g.from.id)).map((g) => (
          <section key={g.from.id} className="rise-in flex flex-col gap-4">
            <h2 className="text-footnote font-medium text-smoke">
              Because you picked <span className="text-paper">{g.from.name}</span>
            </h2>
            <div className="grid grid-cols-3 gap-x-2 gap-y-5">
              {g.artists.map((a, i) => (
                <ArtistTile key={a.id} artist={a} on={pickedIds.has(a.id)} onClick={() => flip(a)} delay={i * 35} />
              ))}
            </div>
          </section>
        ))}

        {!picked.length && !q && (
          <div className="rise-in rounded-panel border border-dashed border-paper/15 p-6 flex flex-col items-center text-center gap-3">
            <div className="flex -space-x-3" aria-hidden="true">
              {["#FFB245", "#FFACBA", "#C9B6FF"].map((c) => (
                <span key={c} className="size-12 rounded-full border-2 border-ink" style={{ background: `radial-gradient(circle at 35% 30%, ${c}, color-mix(in srgb, ${c} 30%, var(--color-ink)))` }} />
              ))}
            </div>
            <p className="text-callout text-pretty">Start with one artist who shaped your sound.</p>
            <p className="text-footnote text-smoke text-pretty -mt-2">
              Anyone works, from The Beatles to your friend&apos;s band. Got your own music? Search your band name and tap &ldquo;is my band&rdquo; at the bottom.
            </p>
          </div>
        )}
      </div>
      <StepFooter>
        {error && <p role="alert" className="text-center text-footnote text-danger">{error}</p>}
        {/* Until there are enough picks the button says how many more, so it never reads as ready. */}
        <Button disabled={picked.length < MIN || saving} onClick={save}>
          {saving
            ? "Saving…"
            : picked.length < MIN
              ? picked.length === 0 ? (signup ? "Pick an artist" : "Pick an artist to continue") : `Pick ${MIN - picked.length} more`
              : signup ? "Continue" : `Save · ${picked.length} picked`}
        </Button>
        {signup && picked.length < MIN && (
          <button type="button" onClick={() => router.push(nav.next)} className="h-11 text-subhead font-medium text-smoke hover:text-paper">
            Skip for now
          </button>
        )}
      </StepFooter>
    </main>
  );
}

/** Your own act, claimed from search: it becomes a project on your profile, not an influence. */
function OwnBand({ draft, update }: { draft: Draft; update: ReturnType<typeof useDraft>["update"] }) {
  const own = draft.band!;
  const now = new Date().getFullYear();
  return (
    <section className="rise-in rounded-card-lg p-4 flex flex-col gap-3 border-[1.5px] border-tungsten/60 bg-[color-mix(in_srgb,#FFB245_10%,var(--color-stage))]">
      <div className="flex items-start gap-3">
        <span className="size-10 rounded-[13px] bg-tungsten text-ink flex items-center justify-center shrink-0" aria-hidden="true">
          <Icon name="star" size={20} />
        </span>
        <span className="flex-1 flex flex-col gap-0.5">
          <span className="text-callout">
            <span className="font-medium">{own.name}</span> goes on your profile
          </span>
          <span className="text-footnote text-smoke text-pretty">As one of your projects, so people can hear your music. Add songs to it after signup.</span>
        </span>
        <button type="button" onClick={() => update({ band: undefined })} aria-label="Remove" className="text-smoke hover:text-paper text-title4 leading-none px-1">
          ×
        </button>
      </div>
      <label className="flex items-center gap-2 text-footnote text-smoke pl-[52px]">
        Since
        <select
          value={own.since}
          onChange={(e) => update({ band: { ...own, since: Number(e.target.value) } })}
          className="h-8 rounded-full bg-ink border border-paper/15 px-3 text-paper text-footnote"
        >
          {Array.from({ length: now - 1969 }, (_, i) => now - i).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}

function ArtistTile({ artist: a, on, onClick, delay }: { artist: Artist; on: boolean; onClick: () => void; delay: number }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="rise-in flex flex-col items-center gap-2 group" style={{ animationDelay: `${delay}ms` }}>
      <span className={`relative rounded-full p-[2px] transition ${on ? "" : "group-hover:scale-[1.03]"}`} style={{ background: on ? GLOW : "transparent" }}>
        <span className={`block rounded-full border-2 border-ink transition ${on ? "" : "opacity-85"}`}>
          <ArtistAvatar artist={a} size={84} />
        </span>
        {on && (
          <span className="absolute right-0 bottom-0 size-7 rounded-full text-ink border-2 border-ink flex items-center justify-center" style={{ background: GLOW }}>
            <CheckIcon size={13} />
          </span>
        )}
      </span>
      <span className={`text-footnote text-center leading-tight ${on ? "text-paper font-medium" : "text-smoke"}`}>{a.name}</span>
    </button>
  );
}

/** Searches /api/artists (Deezer or Apple Music, with photos) 250 ms after typing stops; falls back to the offline catalog. */
function useArtistSearch(q: string) {
  const [found, setFound] = useState<{ q: string; artists: Artist[] }>({ q: "", artists: [] }); // keeps the last results on screen while the next search runs
  const term = q.trim();

  useEffect(() => {
    if (!term) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/artists?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { artists: Artist[] };
        setFound({ q: term, artists: body.artists });
      } catch {
        if (!ctrl.signal.aborted) setFound({ q: term, artists: searchArtists(term) });
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);

  // Still waiting on the answer for what's typed now (the last results stay up meanwhile).
  return { artists: term ? found.artists : [], loading: Boolean(term) && found.q !== term };
}

/** "2.4M fans" from the search provider, or nothing when it doesn't know. */
function fansLabel(a: Artist & { fans?: number }) {
  if (!a.fans || a.fans < 1000) return "";
  return `${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(a.fans)} fans`;
}
