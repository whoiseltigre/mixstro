"use client";

import { NoPhoto } from "@/components/no-photo";
import { haptic } from "@/lib/haptics";
import { useEffect, useState } from "react";
import { ArtistAvatar } from "@/components/artist-avatar";
import { Button, ButtonLink } from "@/components/ui";
import { headlineFor } from "@/lib/instruments";
import { FROM_GENERATOR, saveProfile, savedBandPageId, useDraft } from "@/lib/onboarding";
import { createClient } from "@/lib/supabase/client";

/** Pulse counts signups that started from the band name generator. Once, best effort. */
function countGeneratorSignup() {
  try {
    if (!localStorage.getItem(FROM_GENERATOR)) return;
    localStorage.removeItem(FROM_GENERATOR);
  } catch {
    return;
  }
  createClient()?.rpc("tool_event", { p_name: "bng_profile_done" }).then(() => {}, () => {});
}

export default function Done() {
  const { draft, ready } = useDraft();
  const [state, setState] = useState<"saving" | "saved" | "error">("saving");
  const [error, setError] = useState<string>();
  const [bandPage, setBandPage] = useState<number>();
  // Came in through a bandmate's "Confirm your spot" link: take them back to it.
  const [joinToken, setJoinToken] = useState<string>();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    const t = document.cookie.split("; ").find((c) => c.startsWith("mx_join="))?.slice(8);
    if (t && /^[0-9a-f]{32}$/.test(t)) setJoinToken(t);
  }, []);
  // Invited by a bandmate: once the profile is saved, go straight to the band instead of waiting for a tap.
  useEffect(() => {
    if (state === "saved" && joinToken) window.location.assign(`/join/${joinToken}`);
  }, [state, joinToken]);

  function save() {
    setState("saving");
    setError(undefined);
    saveProfile(draft)
      .catch((e: unknown) => ({ error: e instanceof Error ? e.message : "Your profile didn't save." }))
      .then((r) => {
        if (r.error) {
          setError(r.error);
          setState("error");
          haptic("warning");
        } else {
          setBandPage(savedBandPageId());
          setState("saved");
          haptic("success");
          countGeneratorSignup();
          // No router.refresh() here: if that background fetch fails, Next falls back to reloading the
          // whole page, which the iPhone app showed as "This page missed its cue". Every way on from
          // this screen is a full page load instead, so no copy of an app page from before the save
          // (which would still redirect to signup) can be reused.
        }
      });
  }

  useEffect(() => {
    if (!ready) return;
    save();
    // Save once when the draft has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Home is only reachable once the profile is saved: until then the app sends you back to signup.
  // A full page load, not a client navigation, so no copy of Home fetched before the save
  // (which would still say "no profile yet") can be reused.
  function goHome() {
    window.location.assign("/discover");
  }

  const username = draft.username.replace(/^@/, "").trim().toLowerCase();
  const pageLink = `${origin || "https://app.mixstro.com"}/@${username}`;

  const meta = [headlineFor(draft.instruments, draft.mainInstrument), draft.band?.name, draft.neighborhood.split(",")[0]].filter(Boolean).join(" · ");

  return (
    <main className="min-h-dvh flex flex-col px-5 pt-safe">
      <div className="mt-10 flex flex-col items-center gap-7 text-center">
        <div className="relative">
        {state === "saved" && <Confetti />}
        <div className="rise-in p-px bg-gel-peach/60 rounded-sheet w-[300px] shadow-[0_30px_80px_-30px_var(--color-tungsten)]">
          <div className="rounded-[26.5px] bg-stage overflow-hidden text-left">
            <div className="h-[220px] bg-riser">
              {draft.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                // No photo yet: your instrument's color and icon, the same as your Profile shows.
                <span className="relative block size-full">
                  <NoPhoto instrument={draft.mainInstrument ?? draft.instruments[0]} iconSize={110} />
                </span>
              )}
            </div>
            <div className="p-4 flex flex-col gap-1.5">
              <span className="text-caption text-smoke">{meta}</span>
              <span className="font-display text-title-lg font-semibold tracking-[-0.03em]">{draft.firstName || "You"}</span>
              <div className="flex -space-x-2 pt-1">
                {draft.influences.slice(0, 5).map((a) => (
                  <span key={a.id} className="rounded-full border-2 border-stage">
                    <ArtistAvatar artist={a} size={30} />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <h1 className="font-display text-display font-semibold tracking-[-0.03em]">You&apos;re in.</h1>
          <p className="text-callout leading-[1.45] text-smoke text-pretty">
            {state === "saved"
              ? "One more thing makes your page worth answering: a song. Musicians listen before they reply."
              : "Putting your page together so musicians near you can find it."}
          </p>
          {state === "saved" && username && (
            <a href={pageLink} target="_blank" rel="noreferrer" className="self-center text-subhead font-semibold text-paper underline underline-offset-4 decoration-paper/40">
              {pageLink.replace(/^https?:\/\//, "")}
            </a>
          )}
          {state === "error" && (
            <p role="alert" className="text-footnote text-danger">
              {error}
            </p>
          )}
        </div>
      </div>
      <div className="mt-auto pt-6 pb-safe flex flex-col gap-2.5">
        {draft.band?.name && state === "saved" && (
          <ButtonLink variant="glass" href={bandPage ? `/b/${bandPage}` : "/me/projects"} reload className="mb-1">
            See {draft.band.name}&apos;s page and invite the band
          </ButtonLink>
        )}
        {joinToken && state === "saved" && (
          <ButtonLink href={`/join/${joinToken}`} reload className="mb-1">
            Now confirm your spot in the band
          </ButtonLink>
        )}
        {state === "error" ? (
          <Button onClick={save}>Try again</Button>
        ) : state === "saving" ? (
          <Button disabled>Saving your profile…</Button>
        ) : (
          <>
            {/* One main next step. Sharing and notifications come later, once the page has music on it. */}
            {draft.clips.some((c) => c.kind === "clip") ? (
              <Button onClick={goHome}>Go to Home</Button>
            ) : (
              <>
                <ButtonLink href="/onboarding/sound?next=%2Fdiscover" reload>
                  Add a song
                </ButtonLink>
                <button type="button" onClick={goHome} className="self-center min-h-11 px-4 text-subhead font-semibold text-smoke">
                  Look around first
                </button>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

// Gel-colored confetti that bursts once from behind your new profile card.
const COLORS = ["#FFB245", "#FFACBA", "#C9B6FF", "#FF8A6B", "#F7BF77", "#FFD27A"];
const PIECES = Array.from({ length: 26 }, (_, i) => {
  const angle = (i / 26) * Math.PI * 2 + (i % 3) * 0.3;
  const dist = 140 + ((i * 37) % 90);
  return {
    color: COLORS[i % COLORS.length],
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist * 0.8 - 40),
    rot: ((i * 83) % 360) + 180,
    w: i % 2 ? 6 : 9,
    delay: (i % 5) * 30,
  };
});

function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/3 z-10">
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="confetti absolute block rounded-[2px]"
          style={
            {
              width: p.w,
              height: 14 - p.w / 2,
              background: p.color,
              animationDelay: `${p.delay}ms`,
              "--dx": `${p.dx}px`,
              "--dy": `${p.dy}px`,
              "--rot": `${p.rot}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
