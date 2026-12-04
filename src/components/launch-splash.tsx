/**
 * The app's opening moment (iPhone and Android app only, never the website).
 *
 * The native splash (a still Tungsten logo on Ink) stays up until the page asks to hide it. This
 * overlay draws the same logo in the same spot, so the handoff can't be seen, then brings it to
 * life: a pulse of light runs along the waveform with one soft beat and glow, and the overlay
 * fades into the page underneath (Home's skeleton, or Home itself when it's already loaded).
 * About 1.4 seconds, all CSS (globals.css, "Launch"), so a slow page can never hold it up.
 *
 * The very first launch also shows three lines about what Mixstro is for, about 4.5 seconds in
 * all; a tap skips them. Later launches and reloads in the same session skip the intro.
 *
 * Rendered on every page but hidden (display: none) unless the inline script below finds the app
 * (MixstroApp in the user agent, capacitor.config.ts) on a fresh launch and marks <html data-launch>.
 */

// Same outline as the splash image and app icon (public/icon.svg), 21.9 units square.
const LOGO =
  "4.43 12.84 4.27 12.84 12 20.57 16.89 15.68 19.28 15.68 12 22.95 2.28 13.23 1.05 12 1.9 11.15 4.94 11.15 7.57 12.9 10.05 9.6 11.86 13.72 13.82 7.28 16.97 13.59 18.98 13.59 20.57 12 12 3.43 4.68 10.75 2.29 10.75 12 1.05 22.95 12 19.68 15.28 15.93 15.28 14.2 11.82 12.15 18.57 9.67 12.92 7.96 15.19 4.43 12.84";

/** Never "matches": Mixstro isn't dating (see the product notes). */
const LINES: [string, string, string][] = [
  ["Show your ", "whole musical journey", ""],
  ["Find musicians to ", "start or fill a band", ""],
  ["Find gigs and grow your ", "network", ""],
];

const SCRIPT = `(function(){try{
var d=document.documentElement,el=document.getElementById("mx-launch");
if(!el||!/MixstroApp\\//.test(navigator.userAgent)||sessionStorage.getItem("mx_launched"))return;
sessionStorage.setItem("mx_launched","1");
var intro=!localStorage.getItem("mx_intro_seen");
if(intro)localStorage.setItem("mx_intro_seen","1");
d.setAttribute("data-launch",intro?"intro":"quick");
var done=function(){if(!d.hasAttribute("data-launch"))return;d.removeAttribute("data-launch");window.__mxLaunchDone=true;window.dispatchEvent(new Event("mx:launch-done"));};
el.addEventListener("animationend",function(e){if(e.target===el&&/^launch-(out|skip)$/.test(e.animationName))done();});
el.addEventListener("click",function(){el.classList.add("launch-skipped");});
setTimeout(done,intro?7000:3000);
requestAnimationFrame(function(){requestAnimationFrame(function(){try{var s=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SplashScreen;s&&s.hide();}catch(e){}});});
}catch(e){}})();`;

export function LaunchSplash() {
  return (
    <>
      <div id="mx-launch" className="launch" aria-hidden="true">
        <div className="launch-glow" />
        <div className="launch-logo">
          <svg viewBox="1.05 1.05 21.9 21.9" className="launch-mark">
            <polygon points={LOGO} fill="currentColor" />
          </svg>
          <svg viewBox="1.05 1.05 21.9 21.9" className="launch-mark launch-pulse">
            <polygon points={LOGO} fill="currentColor" />
          </svg>
        </div>
        <div className="launch-intro">
          {LINES.map(([a, b, c], i) => (
            <p key={i} className="launch-line" style={{ "--n": i } as React.CSSProperties}>
              {a}
              <span className="text-tungsten">{b}</span>
              {c}
            </p>
          ))}
          <div className="launch-dots">
            {LINES.map((_, i) => (
              <i key={i} style={{ "--n": i } as React.CSSProperties} />
            ))}
          </div>
          <p className="launch-skip">Tap to skip</p>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}

/** True until the launch animation has finished (or right away on the website). */
export function launchRunning() {
  if (typeof document === "undefined") return false;
  return document.documentElement.hasAttribute("data-launch");
}
