"use client";

import { hasNativeMethod, isNativeApp, nativePlatform, plugin } from "./native";
import { QUIET_PATHS, ratingAllowed, type HappyMoment, type RatingState as State } from "./rating-rules";

/**
 * The "Rate Mixstro" popup: Apple's own (StoreKit) on iPhone and Google Play's in-app review on
 * Android. Asked only right after a good moment, never on someone's first days with the app,
 * never during sign-up, and never more than once every 4 months (3 times ever). The popup itself
 * is the store's: it never asks for five stars and nothing is offered for a review (store rules).
 *
 * The native method ships in the first app update after launch (iOS 1.0 build 3, Android 1.0.1).
 * Until then `requestReview` isn't in the app build and every call here quietly does nothing.
 * Apple and Google also cap how often their popup really shows (Apple: 3 times a year), and may
 * skip it without saying so.
 *
 * To see it on a test phone: open any app page with ?rate=now (skips the waiting rules).
 */

export type { HappyMoment } from "./rating-rules";

const KEY = "mixstro.rating";
/** Let the good news land before the popup slides in. */
const DELAY_MS = 2500;

type ReviewPlugin = { requestReview: () => Promise<unknown> };

function pluginName() {
  return nativePlatform() === "ios" ? "MixstroNative" : "MixstroAndroid";
}

/** True when this app build has the store's rating popup. */
export function canAskForRating() {
  return isNativeApp() && hasNativeMethod(pluginName(), "requestReview");
}

function read(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null;
    return s && typeof s.firstOpen === "number" ? s : null;
  } catch {
    return null;
  }
}

function write(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

/** Counts one app open. Called once per launch by NativeShell. */
export function noteAppOpen() {
  if (!isNativeApp()) return;
  try {
    if (sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, "1");
  } catch {}
  const s = read() ?? { firstOpen: Date.now(), opens: 0, asks: 0, lastAsk: 0 };
  write({ ...s, opens: s.opens + 1 });
}

let scheduled = false;

/**
 * Call right after a good moment. Shows the store's rating popup a moment later if the waiting
 * rules allow it; otherwise does nothing. Survives moving to another screen (accepting a Connect
 * opens the new chat).
 */
export function askForRatingAfter(moment: HappyMoment) {
  if (!canAskForRating() || scheduled) return;
  if (!ratingAllowed(read(), Date.now(), location.pathname)) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    // They left the app, or went into sign-up, in the meantime.
    if (document.visibilityState !== "visible" || QUIET_PATHS.test(location.pathname)) return;
    // Never while they're typing.
    if (document.activeElement?.matches("input, textarea, [contenteditable]")) return;
    const s = read();
    if (!ratingAllowed(s, Date.now(), location.pathname) || !s) return;
    write({ ...s, asks: s.asks + 1, lastAsk: Date.now(), lastMoment: moment });
    void request();
  }, DELAY_MS);
}

async function request() {
  try {
    await plugin<ReviewPlugin>(pluginName())?.requestReview();
  } catch {
    // The store said no this time; nothing to show.
  }
}

/** ?rate=now on any page in the app: show the popup straight away, for testing. */
export function testRatingFromUrl() {
  if (!canAskForRating()) return;
  if (new URLSearchParams(location.search).get("rate") === "now") void request();
}
