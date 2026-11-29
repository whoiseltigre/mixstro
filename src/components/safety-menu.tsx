"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { REPORT_REASONS, type ReportReason, blockUser, reportUser } from "@/lib/safety";
import { Sheet, SheetCloser } from "./sheet";
import { Button } from "./ui";

type View = "closed" | "menu" | "block" | "report" | "reported";

/**
 * What a report is about when it's a piece of content rather than the person: a Board post, a
 * band page, a message in a band chat. The report still names the person who posted it (that's
 * who gets reviewed and can be blocked); the ref goes at the front of the details so the team
 * sees exactly which post or message it was. App Store rule 1.2: everything people post can be
 * reported.
 */
export type ReportAbout = { label: string; ref: string };

type SafetyProps = { username: string; name: string; about?: ReportAbout; canBlock?: boolean };

/** The "…" button on a profile, chat, Board post or band page: block or report (#11). */
export function SafetyMenu(props: SafetyProps) {
  const [open, setOpen] = useState(false);
  const first = props.name.split(" ")[0];
  return (
    <>
      <button type="button" aria-label={props.about ? `More options for ${props.about.label}` : `More options for ${first}`} onClick={() => setOpen(true)} className="hit-slop relative glass size-10 rounded-full flex items-center justify-center shrink-0">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && <SafetySheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The report / block sheet on its own, for callers with their own trigger (a long press on a message). */
export function SafetySheet({ username, name, about, canBlock = true, start = "menu", onClose }: SafetyProps & { start?: "menu" | "report"; onClose: () => void }) {
  const router = useRouter();
  const [view, setView] = useState<View>(start);
  const [reason, setReason] = useState<ReportReason>();
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const first = name.split(" ")[0];

  async function block() {
    setBusy(true);
    const { error } = await blockUser(username);
    setBusy(false);
    if (error) return setError(error);
    router.push("/discover");
  }

  async function report() {
    if (!reason) return;
    setBusy(true);
    const { error } = await reportUser(username, reason, about ? `[${about.ref}] ${details}`.trim() : details);
    setBusy(false);
    if (error) return setError(error);
    setView("reported");
  }

  return (
    <>
      {view !== "closed" && (
        <Sheet onClose={onClose} label="Safety options" center={false} scrimClassName="bg-ink/60" className="max-w-[440px] glass rounded-t-sheet px-5 pt-5 pb-[max(env(safe-area-inset-bottom),20px)] flex flex-col gap-3">
          <SheetCloser>{(close) => (<>
            {view === "menu" && (
              <>
                <SheetButton onClick={() => setView("report")}>{about ? `Report ${about.label}` : `Report ${first}`}</SheetButton>
                {canBlock && <SheetButton danger onClick={() => setView("block")}>Block {first}</SheetButton>}
                <SheetButton onClick={close}>Cancel</SheetButton>
              </>
            )}

            {view === "block" && (
              <>
                <h2 className="text-title3 font-semibold">Block {first}?</h2>
                <p className="text-callout text-smoke text-pretty">
                  You won&apos;t see each other in Today, search, the Board, or Messages. {first} isn&apos;t told.
                </p>
                <Button onClick={block} disabled={busy} variant="danger">Block</Button>
                <Button variant="glass" onClick={() => setView("menu")}>Back</Button>
              </>
            )}

            {view === "report" && (
              <>
                <h2 className="text-title3 font-semibold">What&apos;s wrong?</h2>
                <div className="flex flex-col gap-2" role="radiogroup" aria-label="Reason">
                  {REPORT_REASONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={reason === r.id}
                      onClick={() => setReason(r.id)}
                      className={`h-12 px-4 rounded-2xl text-left text-callout border transition ${reason === r.id ? "bg-paper text-ink border-paper font-semibold" : "border-paper/16"}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <label htmlFor="report-details" className="sr-only">Details</label>
                <textarea
                  id="report-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Anything else we should know? (optional)"
                  rows={2}
                  className="field px-4 py-3 text-body"
                />
                <Button onClick={report} disabled={!reason || busy}>Send report</Button>
              </>
            )}

            {view === "reported" && (
              <>
                <h2 className="text-title3 font-semibold">Thanks for telling us</h2>
                <p className="text-callout text-smoke text-pretty">
                  We review every report. {first} won&apos;t know it was you.{canBlock ? " Want to block them too?" : ""}
                </p>
                {canBlock && <Button onClick={block} disabled={busy} variant="danger">Block {first}</Button>}
                <Button variant="glass" onClick={close}>Done</Button>
              </>
            )}
            {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
          </>)}</SheetCloser>
        </Sheet>
      )}
    </>
  );
}

function SheetButton({ children, danger, onClick }: { children: React.ReactNode; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`h-14 rounded-2xl bg-stage text-body-lg font-semibold ${danger ? "text-danger" : ""}`}>
      {children}
    </button>
  );
}
