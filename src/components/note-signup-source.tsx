"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { SOURCE_COOKIE, cleanCode } from "@/lib/tracking-link";

/**
 * Signup's first screen: if a tracking link (/go/<code>) brought this person, save the code on
 * their new account so Pulse can show which ad, video or creator it was. Runs once, quietly;
 * the database only accepts it for an account made in the last 7 days. The profile itself is only
 * written when signup finishes, so the code is saved against the account, and starters count too.
 */
export function NoteSignupSource() {
  const path = usePathname();
  // Tries on each signup screen until the code is saved (then the cookie is gone and it stops).
  useEffect(() => {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(`${SOURCE_COOKIE}=`))?.slice(SOURCE_COOKIE.length + 1);
    const code = cleanCode(raw ? decodeURIComponent(raw) : null);
    if (!code) return;
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      // True only once the code is really saved on the account, so a failed try keeps it for the next screen.
      const { data: saved } = await supabase.rpc("save_signup_source", { p_code: code });
      if (saved === true) document.cookie = `${SOURCE_COOKIE}=; Max-Age=0; path=/`;
    });
  }, [path]);
  return null;
}
