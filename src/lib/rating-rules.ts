/**
 * When the "Rate Mixstro" popup may show (see rating.ts). Kept apart so the rules can be tested.
 *
 * Apple's guidance (Human Interface Guidelines, "Ratings and reviews"): ask after people show
 * engagement, at a natural break, never on first launch or during onboarding, never mid-task, and
 * leave at least a week or two between asks. Apple shows it 3 times a year at most, so asking
 * more often than that is wasted. Google Play has a similar hidden limit.
 */

export type HappyMoment = "profile-complete" | "chat-reply" | "connected" | "jam-on";

export type RatingState = { asks: number[]; lastMoment?: HappyMoment; celebratedProfile?: boolean };

/** Days between asks (Apple: "at least a week or two"). */
const GAP_DAYS = 14;
/** Asks in any 365 days: Apple's own cap, so a 4th would never show anyway. */
const MAX_PER_YEAR = 3;
/** Never mid sign-up or sign-in. */
export const QUIET_PATHS = /^\/$|^\/(onboarding|join|auth|sign-in|welcome|delete-account)(\/|$)/;

const DAY = 86_400_000;

/** Whether an ask is allowed now. */
export function ratingAllowed(s: RatingState, now: number, path: string) {
  if (QUIET_PATHS.test(path)) return false;
  const recent = s.asks.filter((t) => now - t < 365 * DAY);
  if (recent.length >= MAX_PER_YEAR) return false;
  return recent.every((t) => now - t >= GAP_DAYS * DAY);
}

/** A real back and forth: you've written, they've written back, and their reply is the latest. */
export function isBackAndForth(messages: { mine: boolean }[]) {
  const last = messages[messages.length - 1];
  return messages.length >= 3 && messages.some((m) => m.mine) && Boolean(last) && !last.mine;
}
