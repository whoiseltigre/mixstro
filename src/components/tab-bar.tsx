"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isNativeApp, listen, mixstroNative, setTabbedScreen } from "@/lib/native";
import { useUnread } from "@/lib/use-unread";
import { CreateSheet } from "./create-sheet";
import { useAnySheetOpen } from "./sheet";
import { launchRunning } from "./launch-splash";
import { cx } from "./ui";

import { Icon, type IconName } from "@/components/icon";
// Outline when the tab is off, solid when you're on it: the same rule as the iPhone app's bar
// (house / house.fill in MixstroNativePlugin.swift). Home is a house, the one icon everyone reads.
export const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/discover", label: "Home", icon: "house" },
  // A pinned notice, like the flyer wall at a rehearsal space.
  { href: "/board", label: "Board", icon: "push-pin" },
  { href: "/messages", label: "Messages", icon: "chats-circle" },
  { href: "/me", label: "Profile", icon: "user-circle" },
];

/**
 * The tab a page belongs to. Settings is opened from Profile, so Profile stays lit there, the way
 * an iPhone app keeps its tab selected on screens pushed from it.
 */
export function tabFor(path: string) {
  const p = path.startsWith("/settings") ? "/me" : path;
  return TABS.find((t) => p === t.href || p.startsWith(t.href + "/"));
}

// Full-screen moments (profiles, a conversation, a new connection, search, making something) hide the tab bar.
const FULL_SCREEN = /^\/(m|connected)\/|^\/messages\/.+|^\/search|^\/board\/(new|\d+\/edit)|^\/me\/(projects|highlights)/;

export function TabBar() {
  const [tapped, setTapped] = useState<{ index: number; from: string } | null>(null);
  const path = usePathname();
  const [creating, setCreating] = useState(false);
  const unread = useUnread(path);
  const native = useNativeTabBar(path, creating, unread, () => setCreating(true));
  // Tabs open without a loading screen: once a tab has drawn, quietly fetch the whole of the other
  // tabs (not just their loading shells), like a native app keeps its tabs in memory. Next keeps
  // these for a few minutes and drops them on any save, so it's one fetch per tab, not a stream.
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => {
      for (const tab of TABS) if (tab.href !== path) router.prefetch(tab.href, { kind: "full" as never });
    }, 1200);
    return () => clearTimeout(t);
  }, [path, router]);
  // When the badge number changes, something new is waiting (a Connect, a message): drop the kept
  // copies of the tabs so the next one opened is current, not up to five minutes old.
  const lastUnread = useRef(unread);
  useEffect(() => {
    if (lastUnread.current === unread) return;
    lastUnread.current = unread;
    router.refresh();
  }, [unread, router]);
  // Create opens from the glass + in each tab's top bar (components/tab-header.tsx), the way
  // Apple Music keeps actions up top instead of a floating button over the content.
  useEffect(() => {
    const open = () => setCreating(true);
    window.addEventListener("mx:create", open);
    return () => window.removeEventListener("mx:create", open);
  }, []);
  // Scroll room under the page (pb-tabbar): the native bar plus a breath, so the last card and
  // its button always clear it.
  const clear = native.on && native.barHeight > 0 ? native.barHeight + 24 : 0;
  useEffect(() => {
    const root = document.documentElement.style;
    if (clear) root.setProperty("--tabbar-clear", `${clear}px`);
    else root.removeProperty("--tabbar-clear");
  }, [clear]);
  if (native.on)
    return (
      <>
        {/* The native bar is see-through: fade the page out under it so text never shows through. */}
        {clear > 0 && (
          <div
            aria-hidden="true"
            className="md:hidden pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-[linear-gradient(180deg,rgb(15_13_11/0)_0%,rgb(15_13_11/0.92)_45%,var(--color-ink)_100%)]"
            style={{ height: clear }}
          />
        )}
        <CreateSheet open={creating} onClose={() => setCreating(false)} />
      </>
    );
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
        <Icon name={t.icon} size={27} solid={active} />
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
          <Icon name="plus" size={28} />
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
      listen<{ href?: string }>(n, "tabSelect", ({ href }) => {
        if (!href) return;
        // Tapping the tab you're on scrolls to the top (or back to the tab's first screen).
        if (location.pathname === href) window.scrollTo({ top: 0, behavior: "smooth" });
        else router.push(href);
      }),
      listen(n, "create", onCreate),
    ];
    return () => {
      subs.forEach((off) => off());
      // Leaving the app's tabbed screens (sign out, a public page): hide the bar.
      setTabbedScreen(false);
      n.updateChrome({ visible: false }).catch(() => {});
    };
    // onCreate only opens the sheet; a stale copy is fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native, router]);

  return { on: native, barHeight: bar.height, version: bar.version };
}
