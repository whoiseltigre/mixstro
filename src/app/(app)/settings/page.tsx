"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppleIcon, BackButton, Button, ChevronRight, GoogleIcon, VerifiedMark } from "@/components/ui";
import { deleteAccount, signOut } from "@/lib/safety";
import { createClient } from "@/lib/supabase/client";
import { useVerification } from "@/lib/verification";
import { PauseToggle, PublicPageToggle, VerifiedOnlyToggle } from "./public-page";

export default function Settings() {
  const [confirming, setConfirming] = useState(false);
  // The form opens at the very bottom of the page: bring it up clear of the tab bar.
  const confirmRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (confirming) confirmRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [confirming]);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const verification = useVerification();
  const [linkError, setLinkError] = useState<string>();
  const [signingOut, setSigningOut] = useState(false);

  async function leave() {
    setSigningOut(true);
    const { error } = await signOut();
    if (error) {
      setSigningOut(false);
      return setError(error);
    }
    // A full load, so nothing from this account stays in memory.
    window.location.replace("/");
  }
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    createClient()?.rpc("can_view_pulse").then(({ data }) => setPulse(data === true), () => {});
  }, []);

  async function remove() {
    setBusy(true);
    const { error } = await deleteAccount();
    setBusy(false);
    if (error) return setError(error);
    // A full load, like signing out: the app's screens must not keep running for an account
    // that no longer exists (that showed the error screen in the iPhone app).
    window.location.replace("/");
  }

  return (
    <main className="pt-safe md:pt-6 px-5 md:px-0 pb-32 md:pb-16 flex flex-col gap-6 md:max-w-[680px] md:mx-auto">
      <header className="mt-2 flex flex-col items-start gap-4">
        <BackButton href="/me" />
        <h1 className="headline text-display">Settings</h1>
      </header>

      <section className="flex flex-col gap-3 p-4 rounded-card bg-stage">
        <div className="flex items-center gap-3">
          <VerifiedMark size={28} className={verification.verified ? "text-paper" : "text-paper/25"} />
          <span className="flex-1 flex flex-col gap-0.5">
            <span className="text-callout font-semibold">{verification.verified ? "You're verified" : verification.appleHere ? "Confirm with Apple for a check mark" : "Link Google for a check mark"}</span>
            <span className="text-footnote text-smoke text-pretty">
              {verification.verified
                ? "Your profile shows a check, so people know you're real."
                : verification.appleHere
                  ? "Confirm with your Apple ID and your profile gets a check. It's free, and we never post anything."
                  : "Link your Google account and your profile gets a check. It's free, and we never post anything."}
            </span>
          </span>
        </div>
        {verification.ready && !verification.verified && verification.appleHere && (
          <Button
            variant="glass"
            className="h-12 text-body"
            data-haptic="tap"
            onClick={async () => setLinkError((await verification.linkApple()).error)}
          >
            <AppleIcon /> Verify with Apple
          </Button>
        )}
        {verification.ready && !verification.verified && !verification.appleHere && (
          <Button
            variant="glass"
            className="h-12 text-body"
            onClick={async () => setLinkError((await verification.linkGoogle()).error)}
          >
            <GoogleIcon /> Link Google
          </Button>
        )}
        {linkError && <p role="alert" className="text-footnote text-danger">{linkError}</p>}
      </section>

      <Group title="Privacy">
        <PauseToggle />
        <PublicPageToggle />
        <VerifiedOnlyToggle />
      </Group>

      <ul className="flex flex-col rounded-card bg-stage divide-y divide-paper/8">
        <Row href="/settings/notifications" title="Notifications" sub="Push and email, per type" />
        <Row href="/settings/blocked" title="Blocked" sub="People you've blocked" />
        <Row href="/settings/feedback" title="Send feedback" sub="Tell us what's broken, missing or great" />
        {pulse && <Row href="/pulse" title="Pulse" sub="How Mixstro is doing (only you see this)" />}
        <Row href="/privacy" title="Privacy Policy" />
        <Row href="/terms" title="Terms" />
      </ul>

      <section className="flex flex-col gap-2">
        <h2 className="px-4 text-footnote font-semibold text-smoke">Account</h2>
        {!confirming && (
          <div className="flex flex-col rounded-card bg-stage divide-y divide-paper/8">
            <button type="button" onClick={leave} disabled={signingOut} className="h-14 px-4 text-left text-callout font-semibold disabled:opacity-60">
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
            <button type="button" onClick={() => setConfirming(true)} className="h-14 px-4 text-left text-callout font-semibold text-danger-soft">
              Delete my account
            </button>
          </div>
        )}
        {error && !confirming && <p role="alert" className="px-4 text-footnote text-danger-soft">{error}</p>}
        {!confirming ? null : (
          <div ref={confirmRef} className="flex flex-col gap-3 p-4 rounded-card bg-stage border border-danger/40">
            <p className="text-callout text-pretty">
              This deletes your profile, clips, connections and messages for good. Type <strong>delete</strong> to confirm.
            </p>
            <label htmlFor="confirm-delete" className="sr-only">Type delete to confirm</label>
            <input
              id="confirm-delete"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              className="field field-inset h-[52px] px-4 text-body"
            />
            <Button onClick={remove} disabled={typed.trim().toLowerCase() !== "delete" || busy} variant="danger" className="h-12 text-body">
              {busy ? "Deleting…" : "Delete forever"}
            </Button>
            <Button variant="glass" onClick={() => setConfirming(false)} className="h-12 text-body">Keep my account</Button>
            {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
          </div>
        )}
      </section>
    </main>
  );
}

/** A titled, iPhone-style grouped list: one rounded box, a row per setting, thin lines between. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-4 text-footnote font-semibold text-smoke">{title}</h2>
      <ul className="flex flex-col rounded-card bg-stage divide-y divide-paper/8">{children}</ul>
    </section>
  );
}

function Row({ href, title, sub }: { href: string; title: string; sub?: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-3.5">
        <span className="flex-1 flex flex-col gap-0.5">
          <span className="text-callout font-semibold">{title}</span>
          {sub && <span className="text-footnote text-smoke">{sub}</span>}
        </span>
        <ChevronRight />
      </Link>
    </li>
  );
}
