"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState } from "react";
import { StatusPage } from "@/components/status-page";
import { Button, ButtonLink } from "@/components/ui";
import { describeError as describe } from "@/lib/describe-error";
import { mixstroNative, setTabbedScreen } from "@/lib/native";

/** A page built by an older release asking for script files the new release no longer has. */
const STALE_RELEASE = /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i;
const RELOADED = "mixstro:reloaded-after-error";
const RETRIED = "mixstro:retried-after-error";

/**
 * Most of these are one-off hiccups (a request cut short as the iPhone app wakes up, say), and
 * "Try again" fixes them at once. So try again by ourselves first, at most once every 15 seconds
 * per page, and only show this screen if that fails too.
 */
function shouldRetry() {
  try {
    const last = JSON.parse(sessionStorage.getItem(RETRIED) ?? "null") as { path: string; at: number } | null;
    if (last && last.path === location.pathname && Date.now() - last.at < 15000) return false;
    sessionStorage.setItem(RETRIED, JSON.stringify({ path: location.pathname, at: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  // Blank (the page's own Ink background) while the quiet retry runs, so nothing flashes.
  const [retrying, setRetrying] = useState(true);

  useEffect(() => {
    const info = describe(error);
    console.error(error);
    // The app's screen was replaced by this one before the tab bar could hide itself.
    setTabbedScreen(false);
    mixstroNative()?.updateChrome({ visible: false }).catch(() => {});
    // Sent to the server's logs, so a crash on someone's phone can be found and fixed.
    const retry = shouldRetry();
    const report = JSON.stringify({ source: "oops", ...info, path: location.pathname, retried: retry });
    fetch("/api/client-error", { method: "POST", headers: { "content-type": "application/json" }, body: report, keepalive: true }).catch(() => {});
    // Right after a release, a screen from the previous one can ask for files that are gone:
    // one fresh load fixes it, so do that instead of showing this page (once, never in a loop).
    if (STALE_RELEASE.test(`${info.name} ${info.message}`)) {
      try {
        if (!sessionStorage.getItem(RELOADED)) {
          sessionStorage.setItem(RELOADED, "1");
          window.location.reload();
        }
      } catch {}
    }
    if (retry) {
      startTransition(() => {
        router.refresh();
        reset();
      });
    } else {
      setRetrying(false);
    }
  }, [error, reset, router]);

  if (retrying) return <main className="min-h-dvh bg-ink" aria-busy="true" />;

  return (
    <StatusPage
      code="Oops"
      title="Something went out of tune."
      actions={
        <>
          <Button onClick={reset} className="sm:flex-1">
            Try again
          </Button>
          <ButtonLink href="/" variant="glass" className="sm:flex-1">
            Go home
          </ButtonLink>
        </>
      }
    >
      <p>That one&apos;s on us. Try again, and if it keeps happening, reload the page in a minute.</p>
      {/* A short reference for a screenshot to support; never the full details. */}
      <p className="mt-3 text-caption text-smoke/70 break-words">Error {describe(error).digest ?? describe(error).name}: {describe(error).message.slice(0, 120)}</p>
    </StatusPage>
  );
}
