"use client";

import { useEffect, useState } from "react";
import { BackButton, Button } from "@/components/ui";
import { FadeImg } from "@/components/fade-image";
import { nameWash } from "@/lib/projects";
import { type BlockedPerson, getBlockedPeople } from "@/app/(app)/safety-actions";
import { unblockUser } from "@/lib/safety";

/** Everyone you've blocked, with a way to undo it. */
export default function BlockedSettings() {
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();

  useEffect(() => {
    getBlockedPeople().then(
      (r) => {
        setPeople(r.people);
        setError(r.error);
      },
      () => {
        setPeople([]);
        setError("That didn't load. Check your connection and try again.");
      },
    );
  }, []);

  async function unblock(p: BlockedPerson) {
    setBusy(p.id);
    setError(undefined);
    const { error } = await unblockUser(p.id);
    setBusy(undefined);
    if (error) return setError(error);
    setPeople((list) => (list ?? []).filter((x) => x.id !== p.id));
  }

  return (
    <main className="pt-safe md:pt-6 px-5 md:px-0 pb-32 md:pb-16 flex flex-col gap-6 md:max-w-[680px] md:mx-auto">
      <header className="mt-2 flex flex-col items-start gap-4">
        <BackButton href="/settings" />
        <h1 className="headline text-display">Blocked</h1>
      </header>
      <p className="text-callout text-smoke text-pretty -mt-2">You won&apos;t see each other in Today, search, the Board, or Messages. They aren&apos;t told, and they aren&apos;t told if you unblock them either.</p>

      {people === null ? (
        <div aria-hidden="true" className="h-[72px] rounded-card bg-stage" />
      ) : people.length === 0 ? (
        !error && <p className="text-callout text-smoke">You haven&apos;t blocked anyone.</p>
      ) : (
        <ul className="flex flex-col rounded-card bg-stage divide-y divide-paper/8">
          {people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <span className="relative size-11 rounded-full overflow-hidden shrink-0 flex items-center justify-center text-callout font-semibold" style={{ background: nameWash(p.name) }}>
                {p.photo ? <FadeImg src={p.photo} alt="" className="absolute inset-0 size-full object-cover" /> : p.name.charAt(0).toUpperCase()}
              </span>
              <span className="flex-1 min-w-0 text-callout font-semibold truncate">{p.name}</span>
              <Button variant="glass" size="sm" disabled={busy === p.id} onClick={() => unblock(p)}>
                {busy === p.id ? "Unblocking…" : "Unblock"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
    </main>
  );
}
