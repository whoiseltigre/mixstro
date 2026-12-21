"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useDraft } from "@/lib/onboarding";
import { CreateSheet } from "./create-sheet";
import { TABS, tabFor } from "./tab-bar";
import { useUnread } from "@/lib/use-unread";
import { Wordmark, cx } from "./ui";
import { AREA_GEL, COLOR } from "@/lib/tokens";

import { Icon } from "@/components/icon";
// Each tab's stage-spill color, the same gels the phone screens use.
const GLOW = AREA_GEL;

/** Tablet and desktop navigation: the phone's glass tab bar, moved to the top. Hidden below 768px. */
export function TopBar() {
  const path = usePathname();
  const { draft } = useDraft();
  const [creating, setCreating] = useState(false);
  const unread = useUnread(path);
  const tab = tabFor(path);
  const area = Object.keys(GLOW).find((k) => path === k || path.startsWith(k + "/"));
  const glow = (area && GLOW[area]) ?? COLOR.tungsten;

  return (
    <>
      <div
        aria-hidden="true"
        className="area-glow pointer-events-none fixed inset-x-0 top-0 h-[380px] md:h-[520px] -z-10"
        style={{ "--glow": glow } as React.CSSProperties}
      />
      <header className="hidden md:flex fixed inset-x-0 top-0 z-30 pt-safe">
        <div className="w-full max-w-[1440px] mx-auto h-[88px] px-10 flex items-center justify-between gap-6">
          <Link href="/discover" aria-label="Mixstro, Home" className="shrink-0 lg:w-[220px]">
            <Wordmark size={24} />
          </Link>
          <nav aria-label="Main" className="glass rounded-full p-[5px] flex gap-1">
            {TABS.map((t) => {
              const active = tab?.href === t.href;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "h-11 px-5 rounded-full flex items-center gap-2 text-subhead transition",
                    active ? "bg-paper text-ink font-semibold" : "text-smoke hover:text-paper",
                  )}
                >
                  {t.label}
                  {t.href === "/messages" && unread > 0 && !active && (
                    <span aria-label={`${unread} unread`} className="min-w-5 h-5 px-1.5 rounded-full bg-paper text-ink text-caption2 font-bold flex items-center justify-center">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="shrink-0 lg:w-[220px] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCreating(true)}
              aria-haspopup="dialog"
              className="h-11 px-4 rounded-full bg-tungsten text-ink text-callout font-semibold flex items-center gap-1.5 hover:brightness-105 transition"
            >
              <Icon name="plus" size={16} />
              Create
            </button>
            <Link href="/search" aria-label="Search" className="glass size-11 rounded-full flex items-center justify-center hover:bg-paper/10 transition">
              <Icon name="magnifying-glass" size={20} />
            </Link>
            <Link href="/settings" aria-label="Settings" className="size-11 rounded-full overflow-hidden bg-riser border border-paper/12 flex items-center justify-center text-callout font-semibold">
              {draft.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
              ) : (
                (draft.firstName[0] ?? "").toUpperCase()
              )}
            </Link>
          </div>
        </div>
      </header>
      <div className="hidden md:block">
        <CreateSheet open={creating} onClose={() => setCreating(false)} />
      </div>
    </>
  );
}
