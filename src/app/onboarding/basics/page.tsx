"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  // The username we filled in from your first name. Typing your own stops the auto-fill.
  const autoName = useRef("");
  // What's in the username box right now, for checks that finish after a delay.
  const typedName = useRef(draft.username);
  typedName.current = draft.username;
  const username = draft.username.replace(/^@/, "").toLowerCase();
  const usernameOk = USERNAME.test(username);
  const ok = draft.firstName.trim() && usernameOk && !taken;

  // Google sign-ins arrive with a name and photo; use them as a starting point.
  useEffect(() => {
    if (!ready) return;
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
      if (!draft.username && first) patch.username = autoName.current = await freeUsername(first);
      if (Object.keys(patch).length) update(patch);
    });
    // Only on first load: never overwrite what the person typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Email sign-ups arrive with no name, so fill in a username from the first name as it's typed,
  // until the person writes their own.
  useEffect(() => {
    const first = draft.firstName.trim().split(/\s+/)[0] ?? "";
    if (!ready || !first || draft.username !== autoName.current) return;
    let live = true;
    const t = setTimeout(async () => {
      const name = await freeUsername(first);
      if (live && name && typedName.current === autoName.current) {
        autoName.current = name;
        update({ username: name });
      }
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.firstName, ready]);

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
      <StepHeader step={nav.number} total={nav.total} back={nav.back} next={nav.next} glow={STEP_GLOW.basics} />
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
      </div>
      <StepFooter>
        <Button disabled={!ok} onClick={() => router.push(nav.next)}>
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
