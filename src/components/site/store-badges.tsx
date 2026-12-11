import { ANDROID_URL, IOS_URL } from "@/lib/stores";

/**
 * The official App Store and Google Play badges (Apple and Google artwork, unmodified).
 * Both show everywhere; on an iPhone or Android phone the other store's badge steps back
 * (see .mx-stores in site-pages.css and the data-os flag set by the tiny script below).
 */
export function StoreBadges({ height = 48, className = "" }: { height?: number; className?: string }) {
  return (
    <div className={`mx-stores ${className}`}>
      <a href={IOS_URL} className="ios" aria-label="Download Mixstro on the App Store">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/site/badges/app-store.svg" alt="Download on the App Store" height={height} width={Math.round((height * 161) / 54)} />
      </a>
      <a href={ANDROID_URL} className="android" aria-label="Get Mixstro on Google Play">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/site/badges/google-play.svg" alt="Get it on Google Play" height={height} width={Math.round((height * 180) / 54)} />
      </a>
    </div>
  );
}

/** Marks <html data-os="ios|android"> so phones lead with their own store. */
export const OS_FLAG_SCRIPT = `(function(){var u=navigator.userAgent||"";var d=document.documentElement;if(/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))d.dataset.os="ios";else if(/Android/.test(u))d.dataset.os="android"})()`;
