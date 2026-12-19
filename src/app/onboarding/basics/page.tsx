"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdultCheck } from "@/components/adult-check";
import { LocationField } from "@/components/location-field";
import { StepFooter, StepHeader, StepTitle } from "@/components/step-header";
import { Button, Field } from "@/components/ui";
import { STEP_GLOW, stepNav, useDraft } from "@/lib/onboarding";
import { shrinkPhoto } from "@/lib/photo";
import { createClient } from "@/lib/supabase/client";

const USERNAME = /^[a-z0-9_.]{3,24}$/;

export default function Basics() {
  const router = useRouter();
  const { draft, update, ready } = useDraft();
  const nav = stepNav("basics", draft);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fromGoogle, setFromGoogle] = useState(false);
  const [taken, setTaken] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [askAdult, setAskAdult] = useState(false);
  const [adultNudge, setAdultNudge] = useState(false);
  const adultRef = useRef<HTMLDivElement>(null);
  const username = draft.username.replace(/^@/, "").toLowerCase();
  const usernameOk = USERNAME.test(username);
  const restOk = draft.firstName.trim() && usernameOk && !taken && draft.neighborhood.trim().length > 1;
  const ok = restOk && draft.adultConfirmedAt;

  // The 18+ box can sit below the fold on a phone, so a disabled button gave no clue why.
  // When it's the only thing missing, Continue stays tappable and points at the box instead.
  function next() {
    if (ok) return router.push(nav.next);
    setAdultNudge(true);
    adultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // Google sign-ins arrive with a name and photo; use them as a starting point.
  useEffect(() => {
    if (!ready) return;
    setAskAdult(!draft.adultConfirmedAt);
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      const meta = user?.user_metadata ?? {};
      const first = String(meta.given_name ?? meta.full_name ?? meta.name ?? "").trim().split(/\s+/)[0] ?? "";
      const photo = String(meta.avatar_url ?? meta.picture ?? "");
      const patch: Parameters<typeof update>[0] = {};
      if (!draft.firstName && first) patch.firstName = first;
      if (!draft.avatarUrl && photo.startsWith("https://")) {
        // Ask Google for a bigger square than the default 96px thumbnail.
        patch.avatarUrl = photo.replace(/=s\d+-c$/, "=s400-c");
        setFromGoogle(true);
      }
      if (!draft.username && first) patch.username = await freeUsername(first);
      if (Object.keys(patch).length) update(patch);
    });
    // Only on first load: never overwrite what the person typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Check the username isn't already someone else's.
  useEffect(() => {
    setTaken(false);
    if (!usernameOk) return;
    const t = setTimeout(async () => setTaken(!(await isFree(username))), 350);
    return () => clearTimeout(t);
  }, [username, usernameOk]);

  async function pickPhoto(file?: File) {
    if (!file) return;
    setPhotoError(false);
    try {
      update({ avatarUrl: await shrinkPhoto(file) });
      setFromGoogle(false);
    } catch {
      setPhotoError(true); // e.g. a HEIC file in a browser that can't read it
    }
  }

  return (
    <main className="min-h-dvh flex flex-col isolate">
      <StepHeader step={nav.number} total={nav.total} back={nav.back} glow={STEP_GLOW.basics} />
      <StepTitle eyebrow="About you" color={STEP_GLOW.basics} title="This is you" sub={fromGoogle ? "We brought your name and photo over from Google. Change anything you like." : "Musicians connect faster with a real photo and name."} />
      <div className="px-5 pt-7 flex flex-col gap-5">
        <button type="button" onClick={() => fileRef.current?.click()} className="group flex items-center gap-4 text-left">
          <span className="size-24 rounded-full bg-stage border-[1.5px] border-tungsten/50 shadow-[0_0_0_5px_rgb(255_178_69/0.08)] overflow-hidden flex items-center justify-center shrink-0 transition group-hover:border-paper/40">
            {draft.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.avatarUrl} alt="Your photo" referrerPolicy="no-referrer" className="size-full object-cover" />
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-smoke" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            )}
          </span>
          <span className="flex flex-col gap-1">
            <span className="text-body font-medium">{draft.avatarUrl ? "Change photo" : "Add a photo"}</span>
            <span className="text-footnote text-smoke">
              {photoError
                ? "That photo didn't open. Try a JPEG or PNG."
                : fromGoogle
                  ? "This is your Google photo. A shot of you with your instrument works even better."
                  : "A clear photo of you, ideally with your instrument."}
            </span>
          </span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />

        <Field id="first" label="First name" autoComplete="given-name" value={draft.firstName} onChange={(e) => update({ firstName: e.target.value })} />
        <Field
          id="username"
          label="Username"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="@yourname"
          value={draft.username}
          onChange={(e) => update({ username: e.target.value.replace(/\s/g, "") })}
          hint={
            draft.username && !usernameOk
              ? "3 to 24 letters, numbers, dots or underscores."
              : taken
                ? "That one's taken. Try another."
                : usernameOk
                  ? `Your page: app.mixstro.com/@${username}`
                  : undefined
          }
        />
        <LocationField draft={draft} update={update} />
        {/* Shown when the sign-in screen's checkbox didn't carry over, e.g. an email link opened in another browser. */}
        {askAdult && (
          <div ref={adultRef}>
            <AdultCheck
              checked={Boolean(draft.adultConfirmedAt)}
              onChange={(on) => update({ adultConfirmedAt: on ? new Date().toISOString() : undefined })}
              nudge={adultNudge}
              nudgeText="Tick this box to continue."
            />
          </div>
        )}
      </div>
      <StepFooter>
        <Button disabled={!restOk} onClick={next}>
          Continue
        </Button>
      </StepFooter>
    </main>
  );
}

async function isFree(username: string) {
  const supabase = createClient();
  if (!supabase) return true;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
  return !data || data.id === user?.id;
}

/** "Sundy" → @sundy, or @sundy2, @sundy3… if that's gone. */
async function freeUsername(first: string) {
  const root = first.toLowerCase().normalize("NFKD").replace(/[^a-z0-9_.]/g, "").slice(0, 20).padEnd(3, "_");
  for (const candidate of [root, ...[2, 3, 4, 5, 7, 9].map((n) => `${root}${n}`)]) {
    if (await isFree(candidate)) return candidate;
  }
  return "";
}
