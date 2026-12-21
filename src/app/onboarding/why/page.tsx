"use client";

import { useRouter } from "next/navigation";
import { StepFooter, StepHeader, StepTitle } from "@/components/step-header";
import { Button, CheckIcon, cx } from "@/components/ui";
import { useState } from "react";
import { REASONS, STEP_GLOW, saveProfile, useDraft } from "@/lib/onboarding";
import { haptic } from "@/lib/haptics";

import { Icon, type IconName } from "@/components/icon";
/** "What are you here for?", from "Finish your profile" (no longer a signup step). */

export default function Why() {
  const router = useRouter();
  const { draft, update } = useDraft();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function save() {
    setSaving(true);
    const r = await saveProfile(draft);
    setSaving(false);
    if (r.error) return setError(r.error);
    router.push("/me");
  }

  // One tap per reason. "Find bandmates" covers starting, rebuilding and joining a band alike.
  function tapReason(ids: string[]) {
    try {
      haptic("select");
    } catch {}
    const on = ids.some((id) => draft.goals.includes(id));
    update({ goals: on ? draft.goals.filter((g) => !ids.includes(g)) : [...draft.goals, ...ids] });
  }

  return (
    <main className="min-h-dvh flex flex-col isolate">
      <StepHeader back="/me" glow={STEP_GLOW.why} />
      <StepTitle eyebrow="Your goals" color={STEP_GLOW.why} title="What are you here for?" sub="Pick any. You can change this later." />
      <div className="px-5 pt-7 flex flex-col gap-3">
        {REASONS.map((r, i) => {
          const ids = r.goals.map((g) => g.id);
          const on = ids.some((id) => draft.goals.includes(id));
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={on}
              onClick={() => tapReason(ids)}
              style={{ "--hue": r.color, animationDelay: `${i * 50}ms` } as React.CSSProperties}
              className={cx(
                "press rise-in w-full flex items-center gap-4 p-4 rounded-card-lg border-[1.5px] text-left hover:-translate-y-0.5",
                on
                  ? "border-[var(--hue)] bg-[color-mix(in_srgb,var(--hue)_14%,var(--color-stage))] shadow-[0_10px_30px_-14px_var(--hue)]"
                  : "border-paper/6 bg-stage hover:border-paper/20",
              )}
            >
              <span
                className={cx(
                  "size-12 rounded-field flex items-center justify-center shrink-0 transition",
                  on ? "bg-[var(--hue)] text-ink" : "bg-[color-mix(in_srgb,var(--hue)_16%,transparent)] text-[var(--hue)]",
                )}
              >
                <ReasonIcon id={r.id} />
              </span>
              <span className="flex-1 flex flex-col gap-0.5">
                <span className="text-body-lg font-medium">{r.title}</span>
                <span className="text-footnote text-smoke">{r.sub}</span>
              </span>
              <span
                className={cx(
                  "size-6 rounded-full flex items-center justify-center shrink-0 transition",
                  on ? "bg-[var(--hue)] text-ink" : "border-[1.5px] border-paper/25",
                )}
              >
                {on && <CheckIcon size={13} />}
              </span>
            </button>
          );
        })}
      </div>
      <StepFooter>
        {error && (
          <p role="alert" className="text-footnote text-danger">
            {error}
          </p>
        )}
        <Button disabled={!draft.goals.length || saving} onClick={save}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </StepFooter>
    </main>
  );
}

function ReasonIcon({ id }: { id: string }) {
  // A spotlight on you, people to play with, a ticket for the next show.
  const names: Record<string, IconName> = { showcase: "star", bandmates: "users", network: "ticket" };
  return <Icon name={names[id] ?? "star"} size={24} />;
}
