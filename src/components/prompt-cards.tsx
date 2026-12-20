"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConnectSheet, type ConnectPerson } from "@/components/connect-sheet";
import { announceConnect } from "@/components/push-prompt";
import { successHaptic } from "@/lib/native";
import type { Prompt } from "@/lib/prompts";

/**
 * Prompt answers on a profile, Hinge style: the question small, the answer big. When you can
 * Connect, each answer has its own Connect, and the note arrives with that answer quoted on
 * top, so the conversation starts from something specific.
 */
export function PromptCards({ prompts, person, canConnect }: { prompts: Prompt[]; person: ConnectPerson; canConnect: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState<Prompt | null>(null);
  const first = person.name.split(" ")[0];
  if (!prompts.length) return null;
  return (
    <section className="flex flex-col gap-2.5" aria-label={`${first} in their own words`}>
      {prompts.map((p) => (
        <figure key={p.q} className="relative m-0 rounded-card bg-stage border border-paper/8 p-5 pr-16 flex flex-col gap-1.5">
          <figcaption className="text-footnote font-semibold text-smoke">{p.q}</figcaption>
          <blockquote className="m-0 text-title3 font-semibold leading-[1.3] tracking-[-0.01em] text-pretty">{p.a}</blockquote>
          {canConnect && (
            <button
              type="button"
              onClick={() => setOn(p)}
              aria-label={`Connect with ${first} about this answer`}
              className="absolute right-3 bottom-3 size-11 rounded-full bg-paper/10 border border-paper/15 flex items-center justify-center transition hover:bg-paper/20"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />
                <path d="M12 9v6M9 12h6" />
              </svg>
            </button>
          )}
        </figure>
      ))}
      {on && (
        <ConnectSheet
          person={person}
          about={on}
          onClose={() => setOn(null)}
          onSent={() => {
            successHaptic();
            setOn(null);
            announceConnect(first);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

/** The quoted answer a Connect or first message was about. */
export function AboutQuote({ about, className = "" }: { about: string; className?: string }) {
  const at = about.indexOf(": ");
  const q = at > 0 ? about.slice(0, at) : "";
  const a = at > 0 ? about.slice(at + 2) : about;
  return (
    <span className={`block rounded-tile border-l-2 border-paper/40 bg-paper/6 px-3 py-2 ${className}`}>
      {q && <span className="block text-caption font-semibold text-smoke">{q}</span>}
      <span className="block text-subhead leading-[1.35] text-paper/90">{a}</span>
    </span>
  );
}
