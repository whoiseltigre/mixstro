"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Sheet, SheetCloser } from "./sheet";
import { noteAppOpen, testRatingFromUrl } from "@/lib/rating";
import { APP_SCHEME, closeSafari, isNativeApp, isTabbedScreen, mixstroNative, nativeMenu, nativePlatform, nativePush, openInSafari, plugin, shareLink, tapHaptic } from "@/lib/native";

type Listener = { remove: () => Promise<void> };
type AppPlugin = { addListener: (e: "appUrlOpen", cb: (d: { url: string }) => void) => Promise<Listener> };
type StatusBarPlugin = { setStyle: (o: { style: "DARK" | "LIGHT" | "DEFAULT" }) => Promise<void> };
type SplashPlugin = { hide: () => Promise<void> };
type KeyboardPlugin = { setAccessoryBarVisible: (o: { isVisible: boolean }) => Promise<void> };

/** Links whose long press opens a native menu: musician pages, band pages, public pages. */
const MENU_LINK = /^\/(m|b|p)\/[^/]+\/?$|^\/@[^/]+\/?$/;

/** Only paths inside Mixstro, never another site. */
function safePath(u: string | undefined) {
  // No "//", backslashes or control characters: browsers read "/\\x.com" and "/\t/x.com" as other sites.
  return u && u.startsWith("/") && !u.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(u) ? u : null;
}

/**
 * Glue for the iPhone and Android apps, mounted once in the root layout. Does nothing in a browser.
 * - Marks <html data-native="ios|android"> so CSS and components can hide web-only bits
 *   (Add to Home Screen guides, install prompts).
 * - Links back into the app (sign-in returning from Safari, universal links) open the right page.
 * - Tapping a notification opens the page it is about.
 */
type LinkMenu = { name?: string; href: string };

export function NativeShell() {
  const router = useRouter();
  const path = usePathname();
  const [menu, setMenu] = useState<LinkMenu | null>(null);
  const [inApp, setInApp] = useState(false);

  // When a background page fetch fails, Next quietly reloads the whole page instead; in the app a
  // reload that fails shows "This page missed its cue". Report each one (sendBeacon survives the
  // reload) so the cause can be found.
  useEffect(() => {
    const original = console.error;
    console.error = (...args: unknown[]) => {
      try {
        const first = typeof args[0] === "string" ? args[0] : "";
        if (/Failed to fetch RSC payload|Failed to find Server Action/.test(first)) {
          const err = args.find((a) => a instanceof Error) as Error | undefined;
          const report = JSON.stringify({ source: isNativeApp() ? "app-rsc" : "web-rsc", message: `${first} ${err?.message ?? ""}`.slice(0, 500), name: err?.name, path: location.pathname });
          navigator.sendBeacon?.("/api/client-error", new Blob([report], { type: "application/json" }));
        }
      } catch {}
      original.apply(console, args);
    };
    return () => {
      console.error = original;
    };
  }, []);

  useEffect(() => {
    if (!isNativeApp()) return;
    setInApp(true);
    document.documentElement.dataset.native = nativePlatform();
    // Changed the text size in Settings and came back: follow it.
    const onVisible = () => document.visibilityState === "visible" && nativePlatform() === "ios" && followTextSize();
    if (nativePlatform() === "ios") followTextSize();
    document.addEventListener("visibilitychange", onVisible);
    plugin<StatusBarPlugin>("StatusBar")?.setStyle({ style: "DARK" }).catch(() => {});
    plugin<SplashPlugin>("SplashScreen")?.hide().catch(() => {});
    // No "< > Done" bar above the keyboard; iPhone apps don't have one.
    plugin<KeyboardPlugin>("Keyboard")?.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
    // Tapping a text field never zooms the page in (pinch zoom isn't an app gesture either).
    const vp = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (vp && !/maximum-scale/.test(vp.content)) vp.content += ", maximum-scale=1, user-scalable=no";
    // The service worker caches static files so the app opens fast; never pages (public/sw.js).
    navigator.serviceWorker?.register("/sw.js?app=1", { scope: "/" }).catch(() => {});
    // The "Rate Mixstro" popup waits for a few days and app opens (src/lib/rating.ts).
    noteAppOpen();
    testRatingFromUrl();

    const subs: Promise<Listener>[] = [];

    const app = plugin<AppPlugin>("App");
    if (app) {
      subs.push(
        app.addListener("appUrlOpen", ({ url }) => {
          let parsed: URL;
          try {
            parsed = new URL(url);
          } catch {
            return;
          }
          // com.mixstro.app://auth/callback?code=… : finish sign-in on our own callback page,
          // which reads the sign-in cookie this web view saved before Safari opened.
          if (parsed.protocol === `${APP_SCHEME}:`) {
            closeSafari();
            const path = `/${parsed.host}${parsed.pathname}`.replace(/\/+$/, "");
            if (path === "/auth/callback") window.location.href = `/auth/callback${parsed.search}`;
            return;
          }
          // https://app.mixstro.com/p/maya (universal link) -> same page in the app.
          if (/(^|\.)mixstro\.com$/.test(parsed.hostname)) router.push(`${parsed.pathname}${parsed.search}`);
        }),
      );
    }

    const push = nativePush();
    if (push) {
      subs.push(
        push.addListener("notificationActionPerformed", ((e: { notification?: { data?: { url?: string } } }) => {
          const path = safePath(e.notification?.data?.url);
          if (path) router.push(path);
        }) as (d: never) => void),
      );
    }

    // Pull to refresh: fetch the page's data again, then let the spinner go.
    const native = mixstroNative();
    if (native) {
      subs.push(
        native.addListener("refresh", () => {
          router.refresh();
          setTimeout(() => native.endRefresh().catch(() => {}), 900);
        }),
      );
    }

    // iPhone: a native action sheet. Android has no native one in the shell, so the same three
    // choices come up in Mixstro's own bottom sheet.
    const stopMenus = longPressMenus((href) => router.push(href), mixstroNative() ? null : setMenu);
    const stopLinks = outsideLinksInSheet();
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      stopMenus();
      stopLinks();
      subs.forEach((s) => s.then((l) => l.remove()).catch(() => {}));
    };
  }, [router]);

  // Screens without tabs (sign-in, signup, public pages, the error screen) never show the native
  // tab bar, however you got there: a swipe back, a page restored from the back-forward cache,
  // or an error that replaced the app's screen before it could hide the bar itself.
  useEffect(() => {
    if (!inApp) return;
    const hideIfUntabbed = () => {
      if (!isTabbedScreen()) mixstroNative()?.updateChrome({ visible: false }).catch(() => {});
    };
    const t = setTimeout(hideIfUntabbed, 50);
    const onShow = (e: PageTransitionEvent) => e.persisted && hideIfUntabbed();
    window.addEventListener("pageshow", onShow);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pageshow", onShow);
    };
  }, [inApp, path]);

  return inApp ? (
    <>
      <OfflineBanner />
      {nativePlatform() === "android" && <PullToRefresh path={path} onRefresh={() => router.refresh()} />}
      {menu && <LinkMenuSheet menu={menu} onOpen={() => router.push(menu.href)} onClose={() => setMenu(null)} />}
    </>
  ) : null;
}

/**
 * Dynamic Type: WebKit sizes the system "body" font from the iPhone's text size setting (17px at
 * the default). The ratio becomes --type-scale, which every reading size in tokens.css follows.
 * Kept between 0.88 and 1.35 so the largest accessibility sizes still fit the layouts.
 */
function followTextSize() {
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;font:-apple-system-body";
  probe.textContent = "A";
  document.body.appendChild(probe);
  const size = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  if (!size || Number.isNaN(size)) return;
  const scale = Math.min(1.35, Math.max(0.88, size / 17));
  document.documentElement.style.setProperty("--type-scale", scale.toFixed(3));
}

function LinkMenuSheet({ menu, onOpen, onClose }: { menu: LinkMenu; onOpen: () => void; onClose: () => void }) {
  const url = new URL(menu.href, location.origin).href;
  const row = "h-14 rounded-2xl bg-stage text-body-lg font-semibold";
  return (
    <Sheet onClose={onClose} label={menu.name ?? "Link"} center={false} scrimClassName="bg-ink/60" className="max-w-[440px] glass rounded-t-sheet px-5 pt-5 pb-safe flex flex-col gap-3">
      <SheetCloser>{(close) => (<>
        {menu.name && <p className="text-center text-footnote text-smoke truncate">{menu.name}</p>}
        <button type="button" className={row} onClick={() => { close(); onOpen(); }}>Open</button>
        <button type="button" className={row} onClick={() => { close(); shareLink({ title: menu.name, url }); }}>Share</button>
        <button type="button" className={row} onClick={() => { close(); navigator.clipboard?.writeText(url).catch(() => {}); }}>Copy link</button>
        <button type="button" className={row} onClick={close}>Cancel</button>
      </>)}</SheetCloser>
    </Sheet>
  );
}

/**
 * "You're offline" while the connection is gone, the way native apps say it, instead of a page
 * that silently fails to load. Hides itself the moment the connection is back.
 */
function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  if (!offline) return null;
  return (
    <div role="status" className="fixed z-[60] inset-x-0 flex justify-center pointer-events-none" style={{ top: "calc(env(safe-area-inset-top) + 8px)" }}>
      <span className="glass-thick rounded-full px-4 h-9 flex items-center gap-2 text-footnote font-semibold shadow-[0_10px_30px_-12px_rgb(0_0_0/0.8)]">
        <span className="size-2 rounded-full bg-tungsten" aria-hidden="true" />
        You&apos;re offline. Showing what&apos;s saved.
      </span>
    </div>
  );
}

/**
 * Android pull to refresh (iPhone uses the native one in MixstroNativePlugin.swift): pull down
 * from the top of a page and its data loads again. Off in chats, where pulling down means
 * reading older messages, and while a sheet is open.
 */
function PullToRefresh({ path, onRefresh }: { path: string; onRefresh: () => void }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const state = useRef({ startY: 0, startX: 0, active: false, pull: 0 });
  const off = /^\/messages\/.+/.test(path);
  const TRIGGER = 72;

  useEffect(() => {
    if (off) return;
    const s = state.current;
    const onStart = (e: TouchEvent) => {
      s.active = window.scrollY <= 0 && e.touches.length === 1 && !document.querySelector('[role="dialog"]');
      s.startY = e.touches[0].clientY;
      s.startX = e.touches[0].clientX;
      s.pull = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!s.active) return;
      const dy = e.touches[0].clientY - s.startY;
      const dx = Math.abs(e.touches[0].clientX - s.startX);
      if (dy <= 0 || dx > dy || window.scrollY > 0) {
        if (s.pull) setPull((s.pull = 0));
        if (dx > dy) s.active = false;
        return;
      }
      // Resistance, like a rubber band: the further you pull, the less it moves.
      s.pull = Math.min(110, dy * 0.5);
      setPull(s.pull);
    };
    const onEnd = () => {
      if (!s.active) return;
      s.active = false;
      if (s.pull >= TRIGGER) {
        setBusy(true);
        setPull(TRIGGER);
        tapHaptic("LIGHT");
        onRefresh();
        setTimeout(() => {
          setBusy(false);
          setPull(0);
        }, 900);
      } else {
        setPull(0);
      }
      s.pull = 0;
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [off, onRefresh]);

  if (off || (!pull && !busy)) return null;
  const ready = pull >= TRIGGER;
  return (
    <div aria-hidden="true" className="fixed z-[60] inset-x-0 flex justify-center pointer-events-none" style={{ top: `calc(env(safe-area-inset-top) + ${pull - 36}px)`, transition: pull === 0 || busy ? "top 200ms ease" : undefined }}>
      <span className="glass-thick size-9 rounded-full flex items-center justify-center shadow-[0_8px_24px_-10px_rgb(0_0_0/0.8)]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={busy ? "animate-spin" : undefined} style={busy ? undefined : { transform: `rotate(${pull * 3}deg)`, opacity: ready ? 1 : 0.6 }}>
          <path d="M20 12a8 8 0 11-2.34-5.66M20 4v5h-5" />
        </svg>
      </span>
    </div>
  );
}

/** Pages that belong inside the app. Everything else (Spotify, YouTube, the blog) opens in a sheet. */
function insideApp(url: URL) {
  return url.origin === location.origin || url.hostname === "app.mixstro.com";
}

/**
 * Links that leave Mixstro open in an in-app Safari sheet (a Chrome Custom Tab on Android), the
 * way iPhone apps show the web: swipe it down and you're right back where you were, instead of
 * being thrown out to the Safari app. Covers plain links, target="_blank" and window.open.
 */
function outsideLinksInSheet() {
  const external = (href: string | null | undefined) => {
    if (!href) return null;
    let url: URL;
    try {
      url = new URL(href, location.href);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return insideApp(url) ? null : url.href;
  };

  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    const url = external(a?.getAttribute("href"));
    if (!url) return;
    e.preventDefault();
    e.stopPropagation();
    openInSafari(url).catch(() => {});
  };

  const open = window.open;
  window.open = ((u?: string | URL, target?: string, features?: string) => {
    const url = external(u ? String(u) : null);
    if (url) {
      openInSafari(url).catch(() => {});
      return null;
    }
    return open.call(window, u, target, features);
  }) as typeof window.open;

  document.addEventListener("click", onClick);
  return () => {
    document.removeEventListener("click", onClick);
    window.open = open;
  };
}

/**
 * Press and hold a musician or band link for a native menu (Open, Share, Copy link), the way
 * iPhone apps answer a long press. A tap still just opens the link.
 */
function longPressMenus(open: (href: string) => void, webMenu: ((m: LinkMenu) => void) | null) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let start: { x: number; y: number } | null = null;
  let swallowClick = false;

  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const onStart = (e: TouchEvent) => {
    cancel();
    const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    const href = link?.getAttribute("href") ?? "";
    if (!link || !MENU_LINK.test(href) || e.touches.length !== 1) return;
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    timer = setTimeout(async () => {
      timer = null;
      swallowClick = true;
      const name = (link.getAttribute("aria-label") || link.innerText || "").split("\n").map((t) => t.trim())// Skip badges ("Sample") and all-caps eyebrows ("GUITAR · 3 MI"): the name is the first plain line.
        .find((t) => t && t !== t.toUpperCase() && !/^(sample|new|verified|asked you)$/i.test(t))
        ?.slice(0, 40);
      if (webMenu) {
        tapHaptic("MEDIUM");
        webMenu({ name, href });
        setTimeout(() => (swallowClick = false), 400);
        return;
      }
      const url = new URL(href, location.origin).href;
      const picked = await nativeMenu(name, [{ title: "Open" }, { title: "Share" }, { title: "Copy link" }]);
      if (picked === 0) open(href);
      if (picked === 1) shareLink({ title: name, url });
      if (picked === 2) navigator.clipboard?.writeText(url).catch(() => {});
      setTimeout(() => (swallowClick = false), 400);
    }, 450);
  };

  const onMove = (e: TouchEvent) => {
    if (!start || !timer) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10) cancel();
  };

  const onClick = (e: MouseEvent) => {
    if (!swallowClick) return;
    e.preventDefault();
    e.stopPropagation();
  };

  document.addEventListener("touchstart", onStart, { passive: true });
  document.addEventListener("touchmove", onMove, { passive: true });
  document.addEventListener("touchend", cancel, { passive: true });
  document.addEventListener("touchcancel", cancel, { passive: true });
  document.addEventListener("click", onClick, true);
  return () => {
    cancel();
    document.removeEventListener("touchstart", onStart);
    document.removeEventListener("touchmove", onMove);
    document.removeEventListener("touchend", cancel);
    document.removeEventListener("touchcancel", cancel);
    document.removeEventListener("click", onClick, true);
  };
}
