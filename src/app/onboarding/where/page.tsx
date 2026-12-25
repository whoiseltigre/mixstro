"use client";

import { haptic } from "@/lib/haptics";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdultCheck } from "@/components/adult-check";
import { LocationField } from "@/components/location-field";
import { StepFooter, StepHeader, StepTitle } from "@/components/step-header";
import { Button } from "@/components/ui";
import { REASONS, STEP_GLOW, stepNav, useDraft } from "@/lib/onboarding";

/** Step: where you're based. Its own short screen, so "This is you" is just photo, name and username. */
export default function Where() {
  const router = useRouter();
  const { draft, update, ready } = useDraft();
  const nav = stepNav("where", draft);
  const [askAdult, setAskAdult] = useState(false);
  const [adultNudge, setAdultNudge] = useState(false);
  const adultRef = useRef<HTMLDivElement>(null);
  const placeOk = draft.neighborhood.trim().length > 1;
  const ok = placeOk && draft.adultConfirmedAt;

  // Asked once, here, for every new account (the welcome screen has no box, so people coming back sign straight in).
  useEffect(() => {
    if (ready) setAskAdult(!draft.adultConfirmedAt);
    // Decided once on load, so the box doesn't vanish the moment it's ticked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // When the 18+ box is the only thing missing, Continue stays tappable and points at it.
  function next() {
    if (ok) return router.push(nav.next);
    haptic("warning");
    setAdultNudge(true);
    adultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <main className="min-h-dvh flex flex-col isolate">
      <StepHeader step={nav.number} total={nav.total} back={nav.back} next={nav.next} glow={STEP_GLOW.where} />
      <StepTitle eyebrow="Your scene" color={STEP_GLOW.where} title="Where are you based?" sub="So musicians and gigs near you show up first." />
      <div className="px-5 pt-7 flex flex-col gap-5">
        <LocationField draft={draft} update={update} />
        {/* One tap, optional: it decides who we show you first, and nobody fills it in later. */}
        <fieldset className="flex flex-col gap-2.5">
          <legend className="text-footnote font-semibold text-smoke mb-2.5">What are you here for?</legend>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => {
              const ids = r.goals.map((g) => g.id);
              const on = ids.some((id) => draft.goals.includes(id));
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    haptic("select");
                    update({ goals: on ? draft.goals.filter((g) => !ids.includes(g)) : [...draft.goals, ...ids] });
                  }}
                  className={`press h-11 rounded-full px-4 text-subhead border transition ${on ? "bg-paper text-ink border-paper font-semibold" : "border-paper/15 hover:border-paper/40"}`}
                >
                  {r.title}
                </button>
              );
            })}
          </div>
        </fieldset>
        {askAdult && (
          <div ref={adultRef}>
            <AdultCheck
              checked={Boolean(draft.adultConfirmedAt)}
              onChange={(on) => update({ adultConfirmedAt: on ? new Date().toISOString() : undefined })}
              nudge={adultNudge}
              nudgeText="Check this box to continue."
            />
          </div>
        )}
      </div>
      <StepFooter>
        <Button disabled={!placeOk} onClick={next}>
          Continue
        </Button>
      </StepFooter>
    </main>
  );
}
