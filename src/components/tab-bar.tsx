"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isNativeApp, mixstroNative, setTabbedScreen } from "@/lib/native";
import { useUnread } from "@/lib/use-unread";
import { CreateSheet } from "./create-sheet";
import { useAnySheetOpen } from "./sheet";
import { launchRunning } from "./launch-splash";
import { cx } from "./ui";

export const TABS = [
  {
    href: "/discover",
    label: "Home",
    // The Mixstro diamond and waveform as a line icon. No dating language anywhere ("Matches").
    icon: (
      <>
        <path d="M12 2.8L21.2 12 12 21.2 2.8 12z" />
        <path d="M6.6 12h2.1l1.4-2.4 2.2 5 1.5-2.6h3.6" />
      </>
    ),
  },
  {
    href: "/board",
    label: "Board",
    // A pinned notice, like the flyer wall at a rehearsal space.
    icon: (
      <>
        <rect x="3.5" y="6.5" width="17" height="13.5" rx="2.5" />
        <path d="M12 6.5V4" />
        <circle cx="12" cy="3.2" r="1.2" />
        <path d="M7.5 11.5h5M7.5 15.5h9" />
      </>
    ),
  },
  {
    href: "/messages",
    label: "Messages",
    icon: (
      <>
        <path d="M4 4.5h10.5A1.5 1.5 0 0116 6v6.5a1.5 1.5 0 01-1.5 1.5H9l-3.5 3v-3H4a1.5 1.5 0 01-1.5-1.5V6A1.5 1.5 0 014 4.5z" />
        <path d="M19 8.5h.5A1.5 1.5 0 0121 10v6.5a1.5 1.5 0 01-1.5 1.5H19v3l-3.5-3H11" />
      </>
    ),
  },
  {
    href: "/me",
    label: "Profile",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="10.5" r="3" />
        <path d="M6.5 18c1.2-2.3 3.2-3.5 5.5-3.5s4.3 1.2 5.5 3.5" />
      </>
    ),
  },
];

/**
 * The tab a page belongs to. Settings is opened from Profile, so Profile stays lit there, the way
 * an iPhone app keeps its tab selected on screens pushed from it.
 */
export function tabFor(path: string) {
  const p = path.startsWith("/settings") ? "/me" : path;
  return TABS.find((t) => p === t.href || p.startsWith(t.href + "/"));
}

const PLUS_SIZE = 56; // size-14
const PLUS_GAP = 14;

// Full-screen moments (profiles, a conversation, a new connection, search, making something) hide the tab bar.
const FULL_SCREEN = /^\/(m|connected)\/|^\/messages\/.+|^\/search|^\/board\/new|^\/me\/(projects|highlights)/;

export function TabBar() {
  const [tapped, setTapped] = useState<{ index: number; from: string } | null>(null);
  const path = usePathname();
  const [creating, setCreating] = useState(false);
  const unread = useUnread(path);
  const native = useNativeTabBar(path, creating, unread, () => setCreating(true));
  // App build 2+: Create isn't a tab (it's an action), so a glass + floats above the bar on
  // the tab screens that don't already have their own (the Board has "+ Post").
  const plus = native.on && native.version >= 2 && native.barHeight > 0 && !creating && TABS.some((t) => t.href === path) && path !== "/board";
  // Scroll room under the page (pb-tabbar): the native bar, the floating + when it's there, and a
  // breath, so the last card and its button always clear both.
  const clear = native.on && native.barHeight > 0 ? native.barHeight + (plus ? PLUS_GAP + PLUS_SIZE : 0) + 24 : 0;
  useEffect(() => {
    const root = document.documentElement.style;
    if (clear) root.setProperty("--tabbar-clear", `${clear}px`);
    else root.removeProperty("--tabbar-clear");
  }, [clear]);
  if (native.on) {
    return (
      <>
        {plus && (
          <button
            type="button"
            aria-label="Create"
            aria-haspopup="dialog"
            data-haptic="tap"
            onClick={() => setCreating(true)}
            style={{ bottom: native.barHeight + PLUS_GAP }}
            className="fixed z-20 right-4 size-14 rounded-full bg-tungsten text-ink flex items-center justify-center shadow-spotlight transition active:scale-90"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        )}
        <CreateSheet open={creating} onClose={() => setCreating(false)} />
      </>
    );
  }
  if (FULL_SCREEN.test(path)) return null;

  // The pill moves the moment a tab is tapped, not when the next screen has loaded.
  const lit0 = tabFor(path);
  const current = lit0 ? TABS.indexOf(lit0) : -1;
  const lit = tapped && tapped.from === path ? tapped.index : current;
  // Five columns: two tabs, Create, two tabs.
  const column = lit < 0 ? -1 : lit < 2 ? lit : lit + 1;

  const tab = (t: (typeof TABS)[number], i: number) => {
    const active = i === lit;
    return (
      <Link
        key={t.href}
        href={t.href}
        data-haptic="select"
        onClick={() => setTapped({ index: i, from: path })}
        aria-current={i === current ? "page" : undefined}
        className={cx(
          "press relative z-10 h-16 rounded-hero flex flex-col items-center justify-center gap-1 text-caption font-semibold",
          active ? "text-paper" : "text-paper/70",
        )}
      >
        {t.href === "/messages" && unread > 0 && (
          <span aria-label={`${unread} unread`} className="absolute top-1.5 right-[calc(50%-24px)] min-w-[18px] h-[18px] px-1 rounded-full bg-paper text-ink text-caption2 font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
        <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          {t.icon}
        </svg>
        {t.label}
      </Link>
    );
  };

  return (
    <>
      {/* Phones: one full-width glass bar, big targets, and a bright + in the middle so there's always a next move. */}
      <nav
        aria-label="Main"
        className="md:hidden fixed z-20 left-3 right-3 bottom-[max(env(safe-area-inset-bottom),14px)] mx-auto max-w-[536px] h-[76px] rounded-[38px] glass-thick grid grid-cols-5 items-center px-1.5 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.8)]"
      >
        {/* One glass pill that slides to the lit tab on the snappy spring. */}
        <span
          aria-hidden="true"
          className="absolute left-1.5 top-1.5 h-16 rounded-hero bg-paper/12 transition-[translate,opacity] duration-(--duration-spring) ease-spring-snappy"
          style={{ width: "calc((100% - 12px) / 5)", translate: `${Math.max(column, 0) * 100}% 0`, opacity: column < 0 ? 0 : 1 }}
        />
        {TABS.slice(0, 2).map((t, i) => tab(t, i))}
        <button
          type="button"
          aria-label="Create"
          aria-haspopup="dialog"
          onClick={() => setCreating(true)}
          className="justify-self-center size-[58px] rounded-full bg-tungsten text-ink flex items-center justify-center shadow-spotlight transition active:scale-90"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        {TABS.slice(2).map((t, i) => tab(t, i + 2))}
      </nav>
      <CreateSheet open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

/**
 * In the iPhone app the tab bar is a real iOS one (MixstroNativePlugin.swift): this keeps its
 * active tab, visibility and badge in step with the page, and turns its taps into navigation.
 * `on` is true when the native bar is in charge, so the web bar isn't drawn. Build 1 of the app
 * has a Create tab; build 2+ reports chrome version 2 and leaves Create to the site.
 */
function useNativeTabBar(path: string, creating: boolean, unread: number, onCreate: () => void) {
  const router = useRouter();
  const [native, setNative] = useState(false);
  const [bar, setBar] = useState({ height: 0, version: 1 });
  const sheet = useAnySheetOpen();
  // The native bar waits for the launch animation, so it never sits on top of the logo.
  const [launching, setLaunching] = useState(true);
  useEffect(() => setNative(isNativeApp() && Boolean(mixstroNative())), []);
  useEffect(() => {
    if (!launchRunning()) return setLaunching(false);
    const end = () => setLaunching(false);
    window.addEventListener("mx:launch-done", end);
    return () => window.removeEventListener("mx:launch-done", end);
  }, []);

  useEffect(() => {
    if (!native || launching) return;
    const active = tabFor(path)?.href ?? null;
    const chat = /^\/messages\/.+/.test(path);
    // The Create sheet sits where the bar is, so the bar steps aside while it's open; closing
    // it puts the bar back with the page's own tab selected (not "Create").
    // A tab's first screen has nothing behind it, so the edge swipe back is off there.
    const root = TABS.some((t) => t.href === path);
    mixstroNative()
      ?.updateChrome({ visible: !FULL_SCREEN.test(path) && !creating && !sheet, active, badge: unread, refresh: !chat, back: !root })
      .then((r) => setBar((b) => (r && (r.height !== b.height || (r.version ?? 1) !== b.version) ? { height: r.height, version: r.version ?? 1 } : b)))
      .catch(() => {});
  }, [native, launching, path, creating, unread, sheet]);

  useEffect(() => {
    const n = native ? mixstroNative() : null;
    if (!n) return;
    setTabbedScreen(true);
    const subs = [
      n.addListener("tabSelect", ({ href }) => {
        if (!href) return;
        // Tapping the tab you're on scrolls to the top (or back to the tab's first screen).
        if (location.pathname === href) window.scrollTo({ top: 0, behavior: "smooth" });
        else router.push(href);
      }),
      n.addListener("create", onCreate),
    ];
    return () => {
      subs.forEach((s) => s.then((l) => l.remove()).catch(() => {}));
      // Leaving the app's tabbed screens (sign out, a public page): hide the bar.
      setTabbedScreen(false);
      n.updateChrome({ visible: false }).catch(() => {});
    };
    // onCreate only opens the sheet; a stale copy is fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native, router]);

  return { on: native, barHeight: bar.height, version: bar.version };
}
