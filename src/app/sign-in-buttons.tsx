"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppleIcon, Button, ButtonLink, GoogleButton } from "@/components/ui";
import { NATIVE_AUTH_CALLBACK, isNativeApp, nativeAppleSignIn, nativePlatform, openInSafari } from "@/lib/native";
import { createClient } from "@/lib/supabase/client";

// Apple sign-in needs a paid Apple Developer membership; it stays hidden until the provider is set up.
const APPLE_ENABLED = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === "on";

/**
 * The welcome screen's buttons. They work straight away, like LinkedIn's and Spotify's, so someone
 * coming back just signs in. New accounts tick the "I'm 18 or older" box during signup, on the
 * "Where are you based?" step, before their profile is saved.
 */
export function SignInButtons({ inAppBrowser = false }: { inAppBrowser?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [native, setNative] = useState<"ios" | "android" | null>(null);

  useEffect(() => {
    setNative(isNativeApp() ? (nativePlatform() === "android" ? "android" : "ios") : null);
  }, []);

  async function oauth(provider: "apple" | "google") {
    const supabase = createClient();
    if (!supabase) {
      router.push("/onboarding/basics");
      return;
    }
    if (isNativeApp()) return nativeOauth(provider, supabase);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
    if (error) setError(error.message);
  }

  /**
   * In the iPhone app: Apple uses the native Face ID sheet. Google won't sign in inside an app's
   * web view, so it opens in a Safari sheet (a Chrome Custom Tab on Android, where Apple goes the
   * same way) and comes back through the app's own link
   * (NATIVE_AUTH_CALLBACK, handled in native-shell.tsx).
   */
  async function nativeOauth(provider: "apple" | "google", supabase: NonNullable<ReturnType<typeof createClient>>) {
    try {
      if (provider === "apple" && nativePlatform() === "ios") {
        const apple = await nativeAppleSignIn();
        if (!apple) return setError("Sign in with Apple isn't available in this version of the app.");
        const { data, error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: apple.token, nonce: apple.nonce });
        if (error || !data.user) return setError(error?.message ?? "Apple sign-in didn't finish. Try again.");
        const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", data.user.id).maybeSingle();
        router.replace(profile?.onboarded_at ? "/discover?welcome=back" : "/onboarding/basics");
        return;
      }
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: NATIVE_AUTH_CALLBACK, skipBrowserRedirect: true },
      });
      if (error || !data.url) return setError(error?.message ?? "Couldn't open sign-in.");
      await openInSafari(data.url);
    } catch (e) {
      // Closing Apple's sheet lands here too; that isn't an error worth showing.
      const msg = (e as Error)?.message ?? "";
      if (!/cancel|1001/i.test(msg)) setError("Sign-in didn't finish. Try again.");
    }
  }

  // App Store rule 4.8: an app that offers Google sign-in must offer Sign in with Apple too, so in
  // the iPhone app always shows Apple (native Face ID sheet, needs no web setup). On the website
  // and Android, Apple goes through Supabase's web OAuth, so it waits for NEXT_PUBLIC_APPLE_SIGN_IN.
  const showApple = native === "ios" || APPLE_ENABLED;

  return (
    <div className="flex flex-col gap-2.5">
      {showApple && (
        <Button onClick={() => oauth("apple")}>
          <AppleIcon /> Continue with Apple
        </Button>
      )}
      {/* With no Apple button above it, Google is the main action, so it takes the light style. */}
      {/* Instagram, Facebook and TikTok open links (and ads) in their own browser, where Google
          refuses to sign anyone in ("disallowed_useragent"). There, email is the way in. */}
      {inAppBrowser ? (
        <ButtonLink variant={showApple ? "glass" : "primary"} href="/auth/email">
          Continue with email
        </ButtonLink>
      ) : (
        <>
          <GoogleButton theme={showApple ? "dark" : "light"} onClick={() => oauth("google")} />
          <ButtonLink variant="glass" href="/auth/email">
            Continue with email
          </ButtonLink>
        </>
      )}
      <p className="pt-1 text-center text-caption leading-[1.45] text-smoke text-pretty">
        By continuing, you agree to the Mixstro{" "}
        <Link href="/terms" className="text-paper underline underline-offset-2">Terms</Link> and{" "}
        <Link href="/privacy" className="text-paper underline underline-offset-2">Privacy Policy</Link>.
      </p>
      {error && (
        <p role="alert" className="text-center text-footnote text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
