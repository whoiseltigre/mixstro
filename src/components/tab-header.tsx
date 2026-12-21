"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useDraft } from "@/lib/onboarding";
import { cx } from "./ui";

/**
 * The top of every tab on phones, laid out like Apple Music: the tab's name as a large title with
 * your photo (or the tab's own buttons) on the right. Once the title scrolls away a frosted bar
 * takes over with the name small and centered, the way an iPhone large-title screen collapses.
 * Tablet and desktop get `desktop` instead (the top bar there already has the logo and search).
 */
export function TabHeader({
  title,
  actions,
  profile = true,
  desktop,
  stacked = false,
}: {
  title: string;
  /** The parent is a flex column with gap-7 (Home, Board): cancel that gap above the title so the
   * title sits in the same spot on every tab. */
  stacked?: boolean;
  /** Round glass buttons beside the photo, e.g. Create. */
  actions?: ReactNode;
  /** Your photo on the right, as on every Apple Music tab. Off on Profile itself. */
  profile?: boolean;
  desktop?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const onScroll = () => setCollapsed(window.scrollY > 44);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const show = cx("transition-opacity duration-(--duration-quick) ease-standard", collapsed ? "opacity-100" : "opacity-0");
  const hide = cx("transition-opacity duration-(--duration-quick) ease-standard", collapsed && "opacity-0");
  const right = (live: boolean) => (
    <div className="flex items-center gap-2.5">
      {actions}
      {profile && <ProfileButton tabIndex={live ? 0 : -1} />}
    </div>
  );
  return (
    <>
      <div
        data-own-bar=""
        aria-hidden={!collapsed}
        className={cx(
          "md:hidden sticky top-0 z-30 pt-safe-bar border-b",
          stacked ? "-mb-18" : "-mb-11",
          "transition-[background-color,border-color] duration-(--duration-base) ease-standard",
          collapsed ? "bar-glass border-paper/8" : "border-transparent pointer-events-none",
        )}
      >
        <div className="relative h-11 px-5 flex items-center justify-end">
          <span className={cx("absolute inset-x-0 text-center text-body-lg font-semibold pointer-events-none", show)}>{title}</span>
          <div className={cx("relative", show)}>{right(collapsed)}</div>
        </div>
      </div>
      <div className="md:hidden mt-1 px-5 -mb-2">
        <div className="h-13 flex items-center justify-between gap-4">
          <h1 className={cx("headline text-display truncate", hide)}>{title}</h1>
          <div className={hide}>{right(!collapsed)}</div>
        </div>
      </div>
      {desktop && <div className="hidden md:block">{desktop}</div>}
    </>
  );
}

/** Your photo, top right of every tab: opens your profile. */
export function ProfileButton({ tabIndex }: { tabIndex?: number }) {
  const { draft } = useDraft();
  return (
    <Link
      href="/me"
      aria-label="Your profile"
      tabIndex={tabIndex}
      className="hit-slop relative shrink-0 size-10 rounded-full overflow-hidden bg-riser border border-paper/12 flex items-center justify-center text-callout font-semibold"
    >
      {draft.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={draft.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : draft.firstName ? (
        draft.firstName[0].toUpperCase()
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="9.5" r="3.5" />
          <path d="M5.5 19c1.3-2.8 3.7-4.2 6.5-4.2s5.2 1.4 6.5 4.2" />
        </svg>
      )}
    </Link>
  );
}

const glassButton = "hit-slop relative glass size-10 rounded-full flex items-center justify-center shrink-0";

/** A round glass button for a tab's top bar (link or action). */
export function HeaderButton({ label, href, onClick, children }: { label: string; href?: string; onClick?: () => void; children: ReactNode }) {
  return href ? (
    <Link href={href} aria-label={label} data-haptic="tap" className={glassButton}>
      {children}
    </Link>
  ) : (
    <button type="button" aria-label={label} data-haptic="tap" onClick={onClick} className={glassButton}>
      {children}
    </button>
  );
}

export const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/** Shown only inside the iPhone/Android app (the browser's own tab bar already has a +). */
export function NativeOnly({ children }: { children: ReactNode }) {
  return <span className="native-only">{children}</span>;
}

/** Opens the Create sheet (owned by the tab bar) from anywhere. */
export function openCreate() {
  window.dispatchEvent(new Event("mx:create"));
}

/** Create, as a glass + in a tab's top bar. In the iPhone app this replaces the floating + that covered cards. */
export function CreateButton() {
  return (
    <HeaderButton label="Create" onClick={openCreate}>
      <PlusIcon />
    </HeaderButton>
  );
}
