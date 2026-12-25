"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { SOURCE_COOKIE, cleanCode } from "@/lib/tracking-link";

/**
 * Signup's first screen: if a tracking link (/go/<code>) brought this person, save the code on
 * their new account so Pulse can show which ad, video or creator it was. Runs once, quietly;
 * the database only accepts it for an account made in the last 7 days.
 */
export function NoteSignupSource() {
  useEffect(() => {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(`${SOURCE_COOKIE}=`))?.slice(SOURCE_COOKIE.length + 1);
    const code = cleanCode(raw ? decodeURIComponent(raw) : null);
    if (!code) return;
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { error } = await supabase.rpc("note_signup_source", { p_code: code });
      if (!error) document.cookie = `${SOURCE_COOKIE}=; Max-Age=0; path=/`;
    });
  }, []);
  return null;
}
