/**
 * When the "Rate Mixstro" popup may show (see rating.ts). Kept apart so the rules can be tested.
 */

export type HappyMoment = "chat-reply" | "connected" | "jam-on";

export type RatingState = { firstOpen: number; opens: number; asks: number; lastAsk: number; lastMoment?: HappyMoment };

/** Days with the app before the first ask. */
const MIN_DAYS = 3;
/** App opens before the first ask. */
const MIN_OPENS = 4;
/** Days between asks, and asks ever. */
const GAP_DAYS = 120;
const MAX_ASKS = 3;
/** Never mid sign-up or sign-in. */
export const QUIET_PATHS = /^\/$|^\/(onboarding|join|auth|sign-in|welcome|delete-account)(\/|$)/;

const DAY = 86_400_000;

/** Whether the waiting rules allow an ask now. */
export function ratingAllowed(s: RatingState | null, now: number, path: string) {
  if (!s || QUIET_PATHS.test(path)) return false;
  if (now - s.firstOpen < MIN_DAYS * DAY || s.opens < MIN_OPENS) return false;
  if (s.asks >= MAX_ASKS || now - s.lastAsk < GAP_DAYS * DAY) return false;
  return true;
}
