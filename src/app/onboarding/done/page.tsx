"use client";

import { useEffect, useState } from "react";
import { ArtistAvatar } from "@/components/artist-avatar";
import { SharePage } from "@/components/share-page";
import { Button, ButtonLink } from "@/components/ui";
import { headlineFor } from "@/lib/instruments";
import { FROM_GENERATOR, saveProfile, savedBandPageId, useDraft } from "@/lib/onboarding";
import { createClient } from "@/lib/supabase/client";
import { ShareIcon } from "@/components/push-prompt";
import { currentPushState, enablePush, type PushState } from "@/lib/push-client";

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
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  // iPhone Safari can't do push until Mixstro is on the Home Screen: show how instead of a button that does nothing.
  const [push, setPush] = useState<PushState>("loading");
  useEffect(() => {
    currentPushState().then(setPush).catch(() => setPush("unavailable"));
  }, []);
  const askPush = push === "off" || push === "loading";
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
        } else {
          setBandPage(savedBandPageId());
          setState("saved");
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

  async function enableNotifications() {
    await enablePush().catch(() => {});
    goHome();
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
                // No photo yet: the same big initial your Profile shows, not an empty grey box.
                <span aria-hidden="true" className="size-full flex items-center justify-center headline text-paper/15" style={{ fontSize: 120, background: "radial-gradient(90% 70% at 50% 0%, rgb(255 172 186 / 0.35), transparent 75%)" }}>
                  {(draft.firstName || "Y")[0].toUpperCase()}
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
          <h1 className="font-display text-display font-semibold tracking-[-0.03em]">{state === "saved" ? "Your page is live." : "You're in."}</h1>
          <p className="text-callout leading-[1.45] text-smoke text-pretty">
            {state === "saved"
              ? "Share it with the musicians you know. They see your music first, and every one who joins makes Mixstro better near you."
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
        {state === "saved" && username && (
          <Button variant={shared ? "glass" : "gel"} onClick={() => setSharing(true)}>
            {shared ? "Share it again" : "Share your page"}
          </Button>
        )}
        {push === "install" && state === "saved" && (
          <div className="rounded-card p-4 bg-stage border border-paper/10 flex flex-col gap-1.5 text-left">
            <span className="text-callout font-semibold">Get notified on your iPhone</span>
            <span className="text-subhead leading-[1.45] text-smoke text-pretty">
              Tap <ShareIcon /> Share in Safari, then <b className="text-paper font-semibold">Add to Home Screen</b>. Open Mixstro from your Home Screen and turn on notifications there.
            </span>
          </div>
        )}
        {state === "error" ? (
          <Button onClick={save}>
            Try again
          </Button>
        ) : (
          (askPush || state === "saving") && (
            <Button variant={state === "saved" && username && !shared ? "glass" : "gel"} onClick={enableNotifications} disabled={state === "saving"}>
              {state === "saving" ? "Saving your profile…" : "Turn on notifications"}
            </Button>
          )
        )}
        {state === "saved" && !draft.clips.some((c) => c.kind === "clip") && (
          <ButtonLink variant="glass" href="/me/build" reload>
            Add your songs and bands in one step
          </ButtonLink>
        )}
        {state === "saved" && (
          <Button variant="glass" onClick={goHome}>
            Go to Home
          </Button>
        )}
      </div>
      {sharing && username && (
        <SharePage
          username={username}
          firstName={draft.firstName}
          mine
          url={pageLink}
          openNow
          onClose={() => {
            setSharing(false);
            setShared(true);
          }}
        />
      )}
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
