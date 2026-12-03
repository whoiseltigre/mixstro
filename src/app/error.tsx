"use client";

import { useEffect } from "react";
import { StatusPage } from "@/components/status-page";
import { Button, ButtonLink } from "@/components/ui";
import { mixstroNative, setTabbedScreen } from "@/lib/native";

/** A page built by an older release asking for script files the new release no longer has. */
const STALE_RELEASE = /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i;
const RELOADED = "mixstro:reloaded-after-error";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    // The app's screen was replaced by this one before the tab bar could hide itself.
    setTabbedScreen(false);
    mixstroNative()?.updateChrome({ visible: false }).catch(() => {});
    // Sent to the server's logs, so a crash on someone's phone can be found and fixed.
    const report = JSON.stringify({ message: error.message, name: error.name, digest: error.digest, stack: error.stack, path: location.pathname });
    fetch("/api/client-error", { method: "POST", headers: { "content-type": "application/json" }, body: report, keepalive: true }).catch(() => {});
    // Right after a release, a screen from the previous one can ask for files that are gone:
    // one fresh load fixes it, so do that instead of showing this page (once, never in a loop).
    if (STALE_RELEASE.test(`${error.name} ${error.message}`)) {
      try {
        if (!sessionStorage.getItem(RELOADED)) {
          sessionStorage.setItem(RELOADED, "1");
          window.location.reload();
        }
      } catch {}
    }
  }, [error]);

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
      <p className="mt-3 text-caption text-smoke/70 break-words">Error {error.digest ?? (error.name || "unknown")}: {error.message.slice(0, 120)}</p>
    </StatusPage>
  );
}
