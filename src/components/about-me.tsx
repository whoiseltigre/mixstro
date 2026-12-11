"use client";

import { useEffect, useState } from "react";
import { Button, PencilIcon } from "@/components/ui";
import { createClient, sessionUser } from "@/lib/supabase/client";
import { toast } from "@/components/toast";

const MAX = 300;
const LOCAL = "mixstro:bio";

/** "About me" on your own profile: one short line in your own words, edited in place. */
export function AboutMe() {
  const [bio, setBio] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const user = supabase ? await sessionUser(supabase) : null;
      if (!supabase || !user) return setBio(localStorage.getItem(LOCAL) ?? "");
      const { data } = await supabase.from("profiles").select("bio").eq("id", user.id).maybeSingle<{ bio: string | null }>();
      setBio(data?.bio ?? "");
    })();
  }, []);

  async function save() {
    const next = draft.trim().slice(0, MAX);
    setBusy(true);
    const supabase = createClient();
    const user = supabase ? await sessionUser(supabase) : null;
    if (!supabase || !user) localStorage.setItem(LOCAL, next);
    else {
      const { error } = await supabase.from("profiles").update({ bio: next || null }).eq("id", user.id);
      if (error) {
        setBusy(false);
        return toast("That didn't save. Try again.");
      }
    }
    setBio(next);
    setBusy(false);
    setEditing(false);
  }

  if (bio === null) return null;

  if (editing)
    return (
      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label htmlFor="about-me" className="text-footnote font-semibold text-smoke">
          About you
        </label>
        <textarea
          id="about-me"
          autoFocus
          value={draft}
          maxLength={MAX}
          rows={3}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Guitarist, 10 years in. Into Wilco and Big Thief. Looking for a band that rehearses weekly."
          className="field field-inset px-4 py-3 text-body leading-[1.45] resize-none"
        />
        <div className="flex items-center gap-2.5">
          <span className="text-caption text-smoke tabular-nums flex-1">
            {draft.length}/{MAX}
          </span>
          <Button type="button" variant="glass" size="md" className="!w-auto px-5" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          <Button type="submit" size="md" className="!w-auto px-5" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    );

  return bio ? (
    <button
      type="button"
      onClick={() => {
        setDraft(bio);
        setEditing(true);
      }}
      className="group text-left flex items-start gap-3"
      aria-label="Edit about you"
    >
      <span className="flex-1 text-body leading-[1.5] text-paper/90 text-pretty whitespace-pre-line">{bio}</span>
      <span className="text-smoke group-hover:text-paper shrink-0 pt-1">
        <PencilIcon size={15} />
      </span>
    </button>
  ) : (
    <button
      type="button"
      onClick={() => {
        setDraft("");
        setEditing(true);
      }}
      className="press-card text-left rounded-card-lg border border-dashed border-paper/20 px-4 py-3.5 flex flex-col gap-0.5 hover:bg-paper/5"
    >
      <span className="text-callout font-semibold">Add a line about you</span>
      <span className="text-footnote text-smoke">What you play, what you&rsquo;re into, what you&rsquo;re looking for.</span>
    </button>
  );
}
