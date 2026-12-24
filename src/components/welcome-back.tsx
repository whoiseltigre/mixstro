"use client";

import { useEffect } from "react";
import { toast } from "@/components/toast";

/**
 * Signing in with an account you already have (Apple, Google or email) lands on Home with
 * ?welcome=back. Say so, so nobody wonders whether they just made a second account.
 */
export function WelcomeBack() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("welcome") !== "back") return;
    url.searchParams.delete("welcome");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    toast("Welcome back. You already had an account, so we signed you in.", { duration: 4500 });
  }, []);
  return null;
}
