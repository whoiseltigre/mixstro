"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { connect, connectReady } from "@/app/(app)/actions";
import { type Musician, callName } from "@/lib/mock";
import { aboutPrompt, type Prompt } from "@/lib/prompts";
import { AboutQuote } from "@/components/prompt-cards";
import { localDraft } from "@/lib/onboarding";

const MAX = 280;

/** What the sheet needs to know about the person you're connecting with. */
export type ConnectPerson = Pick<Musician, "id" | "username" | "name" | "instrument"> & Partial<Pick<Musician, "shared">>;

/** Three openers written for this person: one tap sends one. On an answer, they answer it. */
export function openers(m: ConnectPerson, about?: Prompt): string[] {
  if (about) {
    return [
      "Love this answer. Want to get together and play sometime?",
      "Same here, honestly. Would you be up for trying a few songs?",
      "Tell me more! Open to a jam this month?",
    ];
  }
  const first = callName(m);
  const plays = m.instrument && m.instrument !== "Musician" ? m.instrument.toLowerCase() : "";
  return [
    m.shared?.length
      ? `Fellow ${m.shared[0].name} fan here. Want to get together and play sometime?`
      : `Hey ${first}, I like your sound. Want to get together and play sometime?`,
    plays
      ? `I'm putting something together and could use ${/^[aeiou]/.test(plays) ? "an" : "a"} ${plays} player. Interested?`
      : `I'm putting a project together. Would you be up for trying a few songs?`,
    `Would love to hear what you're working on. Open to a jam this month?`,
  ];
}

/** The song picker, returning to this person's page with the Connect sheet open (`?connect=1`).
 *  Always their own page: a list (your network, Today) holds many people and can't tell whom. */
function addSongHref(username: string) {
  return `/onboarding/sound?next=${encodeURIComponent(`/m/${encodeURIComponent(username)}?connect=1`)}`;
}

/**
 * The Connect sheet: every Connect carries a short note. Pick an opener (one tap sends it)
 * or write your own. If you have no song on your profile yet, it asks you to add one first,
 * because musicians answer people they can hear.
 */
export function ConnectSheet({ person, about, onClose, onSent }: { person: ConnectPerson; about?: Prompt; onClose: () => void; onSent: () => void }) {
  const first = callName(person);
  // A song already on your profile means you can Connect: open straight onto the openers instead of
  // a "One sec…" that then swaps title and height. The server still has the final say on send.
  const [ready, setReady] = useState<boolean | null>(() => (localDraft().clips.length > 0 ? true : null));
  const [own, setOwn] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    connectReady().then((r) => setReady((was) => (was && !r.hasMusic ? was : r.hasMusic)), () => setReady(true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = (note: string) =>
    start(async () => {
      setError("");
      const res = await connect(person.id, person.username, note, about ? aboutPrompt(about) : undefined);
      if (res && "needSong" in res && res.needSong) return setReady(false);
      if (res && "error" in res && res.error) return setError(res.error);
      if (res && "sent" in res && res.sent) onSent();
    });

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="connect-title">
      <button type="button" aria-label="Close" onClick={onClose} className="sheet-scrim absolute inset-0 bg-ink/70 backdrop-blur-sm" />
      <div className="sheet-up relative w-full md:max-w-[480px] max-h-[92dvh] overflow-y-auto rounded-t-sheet md:rounded-sheet bg-stage border border-paper/10 px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="connect-title" className="text-title3 font-semibold">
            {ready === null ? <span className="block h-6 w-44 rounded-full bg-paper/8 skeleton-shimmer" aria-label="Loading" /> : ready === false ? "Add a song first" : `Say hi to ${first}`}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="size-11 shrink-0 rounded-full bg-paper/8 flex items-center justify-center hover:bg-paper/14">
            <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" /></svg>
          </button>
        </div>

        {ready === null && (
          // Same height as what comes next, so the sheet doesn't jump when it fills in.
          <div aria-hidden="true" className="flex flex-col gap-2.5 pt-1">
            <span className="block h-4 w-full rounded-full bg-paper/8 skeleton-shimmer" />
            <span className="block h-4 w-11/12 rounded-full bg-paper/8 skeleton-shimmer" />
            <span className="block h-4 w-2/3 rounded-full bg-paper/8 skeleton-shimmer" />
            <span className="mt-2 block h-12 w-full rounded-full bg-paper/8 skeleton-shimmer" />
          </div>
        )}

        {ready === false && (
          <>
            <p className="text-callout text-smoke text-pretty">
              Musicians answer people they can hear. Add one song, a clip or a track from a band you&apos;ve played in, and your Connect to {first} is one tap away.
            </p>
            {/* Straight to the one-screen song picker (find, paste or record), then back here with
                this sheet open again, so the Connect really is one tap away. */}
            <Link href={addSongHref(person.username)} className="h-12 rounded-full bg-paper text-ink text-body font-semibold flex items-center justify-center">
              Add a song
            </Link>
          </>
        )}

        {ready && (
          <>
            {about ? (
              <AboutQuote about={aboutPrompt(about)} className="-mt-1" />
            ) : (
              <p className="text-subhead text-smoke -mt-2">A short note gets far more replies than a blank request. Tap one to send it.</p>
            )}
            <ul className="flex flex-col gap-2">
              {openers(person, about).map((o) => (
                <li key={o}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => send(o)}
                    className="w-full text-left p-3.5 rounded-tile bg-ink/60 border border-paper/10 text-callout leading-[1.4] transition hover:border-paper/50 disabled:opacity-50 flex items-center gap-3"
                  >
                    <span className="flex-1">{o}</span>
                    <span className="shrink-0 text-footnote font-semibold text-paper">Send</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2 pt-1">
              <label htmlFor="connect-note" className="text-footnote font-semibold text-smoke">Or write your own</label>
              <textarea
                id="connect-note"
                value={own}
                onChange={(e) => setOwn(e.target.value)}
                maxLength={MAX}
                rows={3}
                placeholder={`What would you like to play with ${first}?`}
                className="field field-inset p-3.5 text-body leading-[1.45] resize-none"
              />
              <button
                type="button"
                disabled={pending || own.trim().length < 2}
                onClick={() => send(own)}
                className="h-12 rounded-full bg-paper text-ink text-body font-semibold disabled:opacity-40"
              >
                {pending ? "Sending…" : "Send Connect"}
              </button>
            </div>
            {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}
