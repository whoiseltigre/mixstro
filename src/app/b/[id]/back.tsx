"use client";

import { useRouter } from "next/navigation";
import { BackButton } from "@/components/ui";

/** Signed-in members reach a band page from inside the app, so it gets the app's Back, not the site logo. */
export function BandBack() {
  const router = useRouter();
  return (
    <BackButton
      onClick={() => {
        const fromApp = document.referrer.startsWith(window.location.origin) || window.history.length > 1;
        if (fromApp) router.back();
        else router.push("/discover");
      }}
    />
  );
}
