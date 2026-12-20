"use client";

import { useState, useTransition } from "react";
import { useLocalDay } from "@/lib/local-day";
import { BackButton, Button, Field, TextArea, ToggleRow } from "@/components/ui";
import { updatePost, type PostEdit } from "../../actions";

export function EditPostForm({ postId, opening, initial }: { postId: number; opening: boolean; initial: PostEdit }) {
  const [f, setF] = useState<PostEdit>(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const set = (patch: Partial<PostEdit>) => setF((x) => ({ ...x, ...patch }));
  const today = useLocalDay();

  return (
    <main className="min-h-dvh md:min-h-0 pt-safe md:pt-6 px-5 md:px-0 pb-[calc(max(env(safe-area-inset-bottom),16px)+88px)] md:pb-16 md:max-w-[560px] md:mx-auto">
      <form
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await updatePost(postId, f).catch(() => ({ error: "That didn't save. Check your connection and try again." }));
            if (res?.error) setError(res.error);
          });
        }}
      >
        <div className="mt-2">
          <BackButton href={`/board/${postId}`} />
        </div>
        <h1 className="headline text-display-sm md:text-display">Edit your post</h1>
        <Field id="title" label="Headline" value={f.title} maxLength={80} required onChange={(e) => set({ title: e.target.value })} />
        <TextArea id="details" label="Details" value={f.details} maxLength={1000} rows={5} onChange={(e) => set({ details: e.target.value })} />
        <Field id="where" label="Where" placeholder="Echo Park, Los Angeles" value={f.neighborhood} maxLength={80} onChange={(e) => set({ neighborhood: e.target.value })} />
        <div className="flex flex-col gap-3">
          <ToggleRow on={f.paid} onChange={(paid) => set({ paid })}>It&rsquo;s paid</ToggleRow>
          {f.paid && <Field id="pay" label="Pay (optional)" placeholder="$300/day" value={f.pay} maxLength={40} onChange={(e) => set({ pay: e.target.value })} />}
        </div>
        {!opening && <Field id="closes" label="Closes on (optional)" type="date" min={today} value={f.closesOn} onChange={(e) => set({ closesOn: e.target.value })} />}
        {error && <p role="alert" className="text-subhead text-danger-soft">{error}</p>}
        <div className="fixed md:static z-20 inset-x-0 bottom-0 px-5 md:px-0 pt-6 pb-[max(env(safe-area-inset-bottom),16px)] md:p-0 bg-[linear-gradient(180deg,transparent,var(--color-ink)_38%)] md:bg-none">
          <Button type="submit" disabled={pending || f.title.trim().length < 3}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </main>
  );
}
