"use client";

import { useRef, useState } from "react";
import { SafetySheet, type ReportAbout } from "@/components/safety-menu";
import { Sheet, SheetCloser } from "@/components/sheet";
import { tapHaptic } from "@/lib/native";

type Person = { username: string; name: string };

/**
 * Reporting in a band chat (App Store rule 1.2: everything people post can be reported).
 * Press and hold a bandmate's message to report that message, or use the "…" in the header to
 * report someone in the chat.
 */
export function useReportHold(person: Person | undefined, about: ReportAbout) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  if (!person) return { handlers: {}, sheet: null };
  const handlers = {
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      setOpen(true);
    },
    onTouchStart: (e: React.TouchEvent) => {
      cancel();
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      timer.current = setTimeout(() => {
        tapHaptic("MEDIUM");
        setOpen(true);
      }, 500);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const s = start.current;
      if (s && (Math.abs(e.touches[0].clientX - s.x) > 10 || Math.abs(e.touches[0].clientY - s.y) > 10)) cancel();
    },
    onTouchEnd: cancel,
    onTouchCancel: cancel,
  };
  const sheet = open ? <SafetySheet username={person.username} name={person.name} about={about} onClose={() => setOpen(false)} /> : null;
  return { handlers, sheet };
}

export function ChatSafetyButton({ bandId, members }: { bandId: string; members: Person[] }) {
  const [picking, setPicking] = useState(false);
  const [who, setWho] = useState<Person | null>(null);
  if (!members.length) return null;
  return (
    <>
      <button type="button" aria-label="More options" onClick={() => setPicking(true)} className="hit-slop relative glass size-[34px] rounded-full flex items-center justify-center shrink-0">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {picking && (
        <Sheet onClose={() => setPicking(false)} label="Report someone" center={false} scrimClassName="bg-ink/60" className="max-w-[440px] glass rounded-t-sheet px-5 pt-5 pb-safe flex flex-col gap-3">
          <SheetCloser>{(close) => (<>
            <h2 className="text-title3 font-semibold">Report someone in this chat</h2>
            <p className="text-callout text-smoke text-pretty">Or press and hold a message to report just that message.</p>
            {members.map((m) => (
              <button
                key={m.username}
                type="button"
                onClick={() => {
                  setWho(m);
                  close();
                }}
                className="h-14 rounded-2xl bg-stage text-body-lg font-semibold"
              >
                Report {m.name.split(" ")[0]}
              </button>
            ))}
            <button type="button" onClick={close} className="h-14 rounded-2xl bg-stage text-body-lg font-semibold">Cancel</button>
          </>)}</SheetCloser>
        </Sheet>
      )}
      {who && <SafetySheet username={who.username} name={who.name} about={{ label: "this person", ref: `band chat ${bandId}` }} start="report" onClose={() => setWho(null)} />}
    </>
  );
}
