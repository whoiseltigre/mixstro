"use client";

import { useEffect, useState } from "react";
import { NATIVE_AUTH_CALLBACK, isNativeApp, nativeAppleSignIn, nativePlatform, openInSafari } from "@/lib/native";
import { createClient } from "@/lib/supabase/client";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Light verification (#10): a profile is verified once it's tied to a Google account
 * (Apple too, once Sign in with Apple is on). The database keeps profiles.verified_at in sync.
 */
export const VERIFYING_PROVIDERS = ["google", "apple"];

export function useVerification() {
  const [state, setState] = useState<{ ready: boolean; verified: boolean; signedIn: boolean }>({ ready: false, verified: false, signedIn: false });
  // In the iPhone app, verify with Apple's Face ID sheet: Google needs a Safari detour there.
  const [appleHere, setAppleHere] = useState(false);
  useEffect(() => setAppleHere(isNativeApp() && nativePlatform() === "ios"), []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return setState({ ready: true, verified: false, signedIn: false });
    supabase.auth.getUser().then(({ data: { user } }) => {
      const verified = Boolean(user?.identities?.some((i) => VERIFYING_PROVIDERS.includes(i.provider)));
      setState({ ready: true, verified, signedIn: Boolean(user) });
    });
  }, []);

  async function linkGoogle(): Promise<{ error?: string }> {
    const supabase = createClient();
    if (!supabase) return { error: "Verification needs a real account. It's off in demo mode." };
    if (isNativeApp()) {
      // Google won't sign in inside the app's web view: use a Safari sheet that returns to the app.
      const { data, error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: { redirectTo: `${NATIVE_AUTH_CALLBACK}?next=/settings`, skipBrowserRedirect: true },
      });
      if (error || !data?.url) return { error: error?.message ?? "Couldn't open Google." };
      await openInSafari(data.url);
      return {};
    }
    const { error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=/settings` },
    });
    return error ? { error: error.message } : {};
  }

  /**
   * Links the person's Apple ID to this account from the native sheet. supabase-js 2.72 can only
   * link through a web redirect, which Apple isn't set up for, so this makes the same call newer
   * versions make (an ID token with link_identity). A database trigger then sets verified_at.
   */
  async function linkApple(): Promise<{ error?: string }> {
    const supabase = createClient();
    if (!supabase) return { error: "Verification needs a real account. It's off in demo mode." };
    try {
      const apple = await nativeAppleSignIn();
      if (!apple) return { error: "This version of the app can't verify with Apple yet. Update the app, or link Google on the website." };
      const { data } = await supabase.auth.getSession();
      const jwt = data.session?.access_token;
      if (!jwt) return { error: "Sign in again, then try once more." };
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=id_token`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "apple", id_token: apple.token, nonce: apple.nonce, link_identity: true }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = String(body?.msg ?? body?.error_description ?? body?.message ?? "");
        if (/already|exists|linked/i.test(msg)) return { error: "That Apple ID already belongs to another Mixstro account." };
        return { error: "Apple didn't finish verifying. Try again." };
      }
      if (body?.access_token && body?.refresh_token) {
        await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
      }
      setState((s) => ({ ...s, verified: true }));
      return {};
    } catch (e) {
      // Closing Apple's sheet lands here; that isn't an error worth showing.
      const msg = (e as Error)?.message ?? "";
      return /cancel|1001/i.test(msg) ? {} : { error: "Apple didn't finish verifying. Try again." };
    }
  }

  return { ...state, appleHere, linkGoogle, linkApple };
}
