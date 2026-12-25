import { ANDROID_URL, IOS_URL } from "./stores";

/**
 * Tracking links: app.mixstro.com/go/<code> for an ad, a video, a creator or a post.
 * The code is what Pulse shows, so make it readable: "ig-reel-drummer", "creator-jenna".
 */
export const SOURCE_COOKIE = "mx_src";
export const SOURCE_COOKIE_DAYS = 30;

const CODE = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** A link code, cleaned up (lowercase, spaces to dashes), or null if it isn't one. */
export function cleanCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toLowerCase().replace(/\s+/g, "-");
  return CODE.test(code) ? code : null;
}

/**
 * Apple's campaign links need the account's provider token (App Store Connect > Analytics >
 * Acquisition > Campaigns > Generate link; it's the pt= number and never changes). Not a secret.
 * Until it's filled in, App Store links go out without a campaign and Apple can't count them.
 */
export const APPLE_PROVIDER_TOKEN = "";

/** The App Store link with this code as Apple's campaign token, for App Store Connect's Campaigns report. */
export function iosStoreLink(code: string) {
  if (!APPLE_PROVIDER_TOKEN) return IOS_URL;
  return `${IOS_URL}?pt=${APPLE_PROVIDER_TOKEN}&ct=${encodeURIComponent(code.slice(0, 30))}&mt=8`;
}

/** The Google Play link with this code as the campaign, for Play Console's acquisition reports. */
export function androidStoreLink(code: string) {
  const referrer = `utm_source=${code}&utm_medium=link&utm_campaign=${code}`;
  return `${ANDROID_URL}&referrer=${encodeURIComponent(referrer)}`;
}

/** Link previews and crawlers open links too; their taps aren't people. */
export const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|discord|skype|embedly|vkshare|curl|wget|python|headless/i;

/** Instagram, Facebook, TikTok and similar apps open links in their own browser, where Google sign-in is blocked. */
export const IN_APP_BROWSER_UA = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|musical_ly|BytedanceWebview|TikTok|Snapchat|LinkedInApp|Threads|Barcelona/i;
