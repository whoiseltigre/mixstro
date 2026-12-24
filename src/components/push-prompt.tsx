"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isNativeApp } from "@/lib/native";
import { type PushState, currentPushState, enablePush } from "@/lib/push-client";
import { Sheet, SheetCloser } from "./sheet";
import { Button } from "./ui";

import { Icon } from "@/components/icon";
const ASKED = "mixstro:push-asked";
const SYNCED = "mixstro:push-synced";
const FIRST_SEEN = "mixstro:first-seen";
export const CONNECTED_EVENT = "mixstro:connected";

/** Call after a Connect is sent, so the push ask shows up at the moment it makes sense. */
export function announceConnect(firstName?: string) {
  window.dispatchEvent(new CustomEvent(CONNECTED_EVENT, { detail: { firstName } }));
}

/** Pages where a sheet would get in the way of what you're doing (a chat, the signup flow). */
const QUIET = /^\/(messages\/.|onboarding|me\/build|settings)/;

/**
 * Lives in the app layout. After your first Connect it offers notifications once
 * ("Know when Maya answers"), or on iPhone explains Add to Home Screen. In the iPhone and
 * Android apps it also asks once on its own, but not on the first day: a brand-new member gets
 * something out of the app before being asked. People who never Connect still get asked later.
 * It also re-saves this device's subscription once a day, so it follows whoever is signed in.
 */
export function PushPrompt() {
  const [ask, setAsk] = useState<{ state: PushState; name?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const path = usePathname() ?? "";

  // The apps: ask once, unprompted, when you're on a calm screen.
  useEffect(() => {
    if (!isNativeApp() || QUIET.test(path)) return;
    try {
      if (localStorage.getItem(ASKED)) return;
      const first = Number(localStorage.getItem(FIRST_SEEN) ?? 0);
      if (!first) localStorage.setItem(FIRST_SEEN, String(Date.now()));
      if (!first || Date.now() - first < 24 * 3600_000) return;
    } catch {
      return;
    }
    const t = setTimeout(async () => {
      const state = await currentPushState().catch(() => "unavailable" as PushState);
      if (state !== "off") return;
      try {
        if (localStorage.getItem(ASKED)) return;
        localStorage.setItem(ASKED, String(Date.now()));
      } catch {
        return;
      }
      setAsk((a) => a ?? { state });
    }, 2500);
    return () => clearTimeout(t);
  }, [path]);

  useEffect(() => {
    // Keep an existing subscription attached to the person signed in now.
    try {
      const last = Number(localStorage.getItem(SYNCED) ?? 0);
      if (Date.now() - last > 24 * 3600_000) {
        currentPushState().then(async (s) => {
          if (s !== "on") return;
          await enablePush().catch(() => {});
          localStorage.setItem(SYNCED, String(Date.now()));
        });
      }
    } catch {
      // Private mode: fine.
    }

    const onConnect = async (e: Event) => {
      try {
        if (localStorage.getItem(ASKED)) return;
      } catch {
        return;
      }
      const state = await currentPushState();
      if (state !== "off" && state !== "install") return;
      try {
        localStorage.setItem(ASKED, String(Date.now()));
      } catch {
        // Private mode: may ask again next time.
      }
      setAsk({ state, name: (e as CustomEvent<{ firstName?: string }>).detail?.firstName });
    };
    window.addEventListener(CONNECTED_EVENT, onConnect);
    return () => window.removeEventListener(CONNECTED_EVENT, onConnect);
  }, []);

  if (!ask) return null;
  const who = ask.name ?? "they";
  return (
    <Sheet onClose={() => setAsk(null)} labelledBy="push-title" scrimClassName="bg-ink/60 backdrop-blur-sm" className="glass md:max-w-[420px] rounded-t-sheet md:rounded-sheet p-6 pb-safe md:pb-6 flex flex-col gap-4">
      <SheetCloser>{(close) => (<>
        <span className="size-12 rounded-2xl bg-gel-teal/20 text-gel-teal flex items-center justify-center" aria-hidden="true">
          <BellIcon />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 id="push-title" className="headline text-title1">
            {ask.name ? `Know when ${ask.name} answers` : "Know when musicians write to you"}
          </h2>
          {ask.state === "install" ? (
            <p className="text-callout leading-[1.45] text-smoke text-pretty">
              On iPhone, notifications work once Mixstro is on your Home Screen. Tap <ShareIcon /> Share below, then <b className="text-paper font-semibold">Add to Home Screen</b>, and open Mixstro from there.
            </p>
          ) : (
            <p className="text-callout leading-[1.45] text-smoke text-pretty">
              We&apos;ll only tell you about messages, Connects, band invites, jams and Board answers. Change it any time in Settings.
            </p>
          )}
        </div>
        {ask.state === "install" ? (
          <Button onClick={close}>Got it</Button>
        ) : (
          <>
            <Button
              variant="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await enablePush().catch(() => {});
                setBusy(false);
                close();
              }}
            >
              {busy ? "Turning on…" : "Turn on notifications"}
            </Button>
            <button type="button" onClick={close} className="h-11 text-callout font-semibold text-smoke">
              {who === "they" ? "Not now" : "Not now, I'll check back"}
            </button>
          </>
        )}
      </>)}</SheetCloser>
    </Sheet>
  );
}

function BellIcon() {
  return (
    <Icon name="bell" size={24} />
  );
}

export function ShareIcon() {
  return (
    <Icon name="export" size={14} className="inline -mt-1 text-paper" />
  );
}
