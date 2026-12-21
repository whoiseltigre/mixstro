"use client";

import { useRouter } from "next/navigation";
import { StepFooter, StepHeader, StepTitle } from "@/components/step-header";
import { Button, CheckIcon, cx } from "@/components/ui";
import { type Draft, STEP_GLOW, stepNav, useDraft } from "@/lib/onboarding";
import { haptic } from "@/lib/haptics";

import { Icon, type IconName } from "@/components/icon";
/** The first question: just you, or you and your band. Band signups get a band step and a band page. */
const CHOICES: { id: NonNullable<Draft["signupAs"]>; title: string; sub: string; hue: string; icon: IconName }[] = [
  {
    id: "solo",
    title: "Just me",
    sub: "Show off your music, find people to play with, land gigs.",
    hue: "#FFB245",
    icon: "user",
  },
  {
    id: "band",
    title: "Me and my band",
    sub: "Your profile plus a page for the band, with its music and members.",
    hue: "#FFACBA",
    icon: "users",
  },
];

export default function Who() {
  const router = useRouter();
  const { draft, update } = useDraft();
  const nav = stepNav("who", draft);

  return (
    <main className="min-h-dvh flex flex-col isolate">
      <StepHeader step={nav.number} total={nav.total} back={nav.back} next={nav.next} glow={STEP_GLOW.who} />
      <StepTitle eyebrow="Welcome" color={STEP_GLOW.who} title="Who's joining Mixstro?" sub="Bands are run by their members, so everyone gets their own profile. We'll set up the band page with you." />
      <div className="px-5 pt-7 flex flex-col gap-3">
        {CHOICES.map((c, i) => {
          const on = draft.signupAs === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                try {
                  haptic("select");
                } catch {}
                // Switching to "Just me" drops a band started on the band step.
                update(c.id === "solo" ? { signupAs: c.id, band: undefined } : { signupAs: c.id });
              }}
              style={{ "--hue": c.hue, animationDelay: `${i * 60}ms` } as React.CSSProperties}
              className={cx(
                "press rise-in w-full flex items-center gap-4 p-5 rounded-panel border-[1.5px] text-left hover:-translate-y-0.5",
                on
                  ? "border-[var(--hue)] bg-[color-mix(in_srgb,var(--hue)_14%,var(--color-stage))] shadow-[0_12px_34px_-14px_var(--hue)]"
                  : "border-paper/6 bg-stage hover:border-paper/20",
              )}
            >
              <span
                className={cx(
                  "size-14 rounded-[17px] flex items-center justify-center shrink-0 transition",
                  on ? "bg-[var(--hue)] text-ink" : "bg-[color-mix(in_srgb,var(--hue)_16%,transparent)] text-[var(--hue)]",
                )}
              >
                <Icon name={c.icon} size={28} />
              </span>
              <span className="flex-1 flex flex-col gap-1">
                <span className="text-title4 font-medium">{c.title}</span>
                <span className="text-footnote leading-snug text-smoke text-pretty">{c.sub}</span>
              </span>
              <span className={cx("size-6 rounded-full flex items-center justify-center shrink-0 transition", on ? "bg-[var(--hue)] text-ink" : "border-[1.5px] border-paper/25")}>
                {on && <CheckIcon size={13} />}
              </span>
            </button>
          );
        })}
      </div>
      <StepFooter>
        <Button disabled={!draft.signupAs} onClick={() => router.push(nav.next)}>
          Continue
        </Button>
      </StepFooter>
    </main>
  );
}
