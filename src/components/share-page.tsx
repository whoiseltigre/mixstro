"use client";

import { useEffect, useState } from "react";
import { logEvent } from "@/app/(app)/pmf-actions";
import { BRAND_PATHS } from "./brand-icons";
import { Sheet, SheetCloser } from "./sheet";
import { toast } from "./toast";

import { Icon } from "@/components/icon";
type Props = {
  username: string;
  firstName: string;
  /** Your own page: the copy speaks as you. */
  mine: boolean;
  /** The public link, e.g. https://app.mixstro.com/@sundy */
  url: string;
  className?: string;
  label?: string;
  variant?: "solid" | "glass";
  /** Opened from somewhere else (the + sheet): no button of its own, shown open, onClose when dismissed. */
  openNow?: boolean;
  onClose?: () => void;
};

/**
 * Share a music page. Phones get the native share sheet with the story card attached
 * (that's how it reaches Instagram and TikTok stories); every platform with a share
 * link gets a direct button; and anyone can copy the link or save the card.
 */
export function SharePage({ username, firstName, mine, url, className = "", label, variant = "glass", openNow, onClose }: Props) {
  const [isOpen, setIsOpen] = useState(Boolean(openNow));
  const open = isOpen;
  const setOpen = (on: boolean) => {
    setIsOpen(on);
    if (on && mine) markShared();
    else onClose?.();
  };
  useEffect(() => {
    if (openNow && mine) markShared();
  }, [openNow, mine]);
  // Drawing the story card takes a few seconds. Start as soon as the button is on screen (your own
  // page) or touched (anyone's), so the card is there when the sheet opens instead of an empty box.
  const warm = () => {
    if (typeof window !== "undefined") new window.Image().src = story;
  };
  useEffect(() => {
    if (mine) warm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, username]);
  const [copied, setCopied] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);

  const story = `/p/${username}/story`;
  const text = mine ? "My music, and every band I've played in. Come say hi on Mixstro." : `Have a listen to ${firstName}'s music on Mixstro.`;

  useEffect(() => {
    if (!open) return;
    try {
      const probe = new File([new Blob()], "x.png", { type: "image/png" });
      setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })));
    } catch {
      setCanShareFiles(false);
    }
  }, [open]);

  /** Counts shares of your own page for Pulse (the share loop). */
  const counted = (how: string) => {
    if (mine) logEvent("shared_profile", { how });
  };

  async function storyFile() {
    const blob = await (await fetch(story)).blob();
    return new File([blob], `${username}-mixstro.png`, { type: "image/png" });
  }

  /** The system share sheet, with the story card when the device takes files. */
  async function nativeShare() {
    try {
      if (canShareFiles) await navigator.share({ files: [await storyFile()], text: `${text} ${url}` });
      else await navigator.share({ title: `${firstName} on Mixstro`, text, url });
      counted(canShareFiles ? "story" : "native");
    } catch {
      // Cancelled.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      counted("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  /** Instagram has no share link: phones hand it the story card; elsewhere save the card and copy the link. */
  async function instagram() {
    if (canShareFiles) return nativeShare();
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    const a = document.createElement("a");
    a.href = story;
    a.download = `${username}-mixstro.png`;
    a.click();
    counted("instagram");
    toast("Card saved and link copied. Add both to your story.");
  }

  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  const links = [
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: "x", label: "X", href: `https://x.com/intent/post?text=${t}&url=${u}` },
    { id: "threads", label: "Threads", href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${text} ${url}`)}` },
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { id: "reddit", label: "Reddit", href: `https://www.reddit.com/submit?url=${u}&title=${t}` },
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
  ] as const;

  const hasNative = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <>
      {!openNow && (
      <button
        type="button"
        onClick={() => setOpen(true)}
        onPointerEnter={warm}
        onTouchStart={warm}
        className={`h-12 rounded-full px-5 text-body font-semibold inline-flex items-center justify-center gap-2 transition ${
          variant === "solid" ? "bg-paper text-ink hover:bg-paper/90" : "bg-paper/10 border border-paper/14 backdrop-blur hover:bg-paper/16"
        } ${className}`}
      >
        <ShareIcon />
        {label ?? (mine ? "Share your page" : "Share")}
      </button>
      )}

      {open && (
        <Sheet
          onClose={() => setOpen(false)}
          labelledBy="share-title"
          scrimClassName="bg-ink/70 backdrop-blur-sm"
          className="md:max-w-[520px] max-h-[92dvh] overflow-y-auto rounded-t-sheet md:rounded-sheet bg-stage border border-paper/10 px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-5"
        >
          <SheetCloser>{(close) => (<>
            <div className="flex items-center justify-between">
              <h2 id="share-title" className="text-title3 font-semibold">
                {mine ? "Share your music page" : `Share ${firstName}'s page`}
              </h2>
              <button type="button" onClick={close} aria-label="Close" className="hit-slop relative size-9 rounded-full bg-paper/8 flex items-center justify-center hover:bg-paper/14">
                <Icon name="x" size={14} />
              </button>
            </div>

            <div className="flex gap-4 items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={story} alt="Your story card" width={108} height={192} className="w-[108px] h-[192px] rounded-field bg-riser skeleton-shimmer object-cover shrink-0 border border-paper/10" />
              <div className="flex flex-col gap-2.5 min-w-0">
                <p className="text-subhead text-smoke leading-snug">
                  {mine ? "A story card for Instagram and TikTok, and a link that plays your music for anyone, no account needed." : "Anyone can open the link and play their music, no account needed."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {hasNative && (
                    <button type="button" onClick={nativeShare} className="h-11 rounded-full px-4 bg-paper text-ink text-subhead font-semibold inline-flex items-center gap-2">
                      <Mark id="instagram" size={15} />
                      {canShareFiles ? "Share to a story" : "Share"}
                    </button>
                  )}
                  <a href={story} download={`${username}-mixstro.png`} onClick={() => counted("card")} className="h-11 rounded-full px-4 border border-paper/16 text-subhead font-semibold inline-flex items-center hover:border-paper/40">
                    Save card
                  </a>
                </div>
              </div>
            </div>

            <ul className="grid grid-cols-4 gap-y-4 gap-x-2">
              {/* Where musicians actually share: a text to the band, and Instagram. */}
              <li>
                <a href={`sms:?&body=${encodeURIComponent(`${text} ${url}`)}`} onClick={() => counted("messages")} className="flex flex-col items-center gap-1.5 group">
                  <span className="size-12 rounded-full bg-paper/8 flex items-center justify-center transition group-hover:bg-paper/16">
                    <Icon name="chat-circle" size={20} />
                  </span>
                  <span className="text-caption text-smoke">Messages</span>
                </a>
              </li>
              <li>
                <button type="button" onClick={instagram} className="w-full flex flex-col items-center gap-1.5 group">
                  <span className="size-12 rounded-full bg-paper/8 flex items-center justify-center transition group-hover:bg-paper/16">
                    <Mark id="instagram" size={20} />
                  </span>
                  <span className="text-caption text-smoke">Instagram</span>
                </button>
              </li>
              {links.map((l) => (
                <li key={l.id}>
                  <a href={l.href} target="_blank" rel="noopener noreferrer" onClick={() => counted(l.id)} className="flex flex-col items-center gap-1.5 group">
                    <span className="size-12 rounded-full bg-paper/8 flex items-center justify-center transition group-hover:bg-paper/16">
                      <Mark id={l.id} size={20} />
                    </span>
                    <span className="text-caption text-smoke">{l.label}</span>
                  </a>
                </li>
              ))}
              <li>
                <button type="button" onClick={copy} className="w-full flex flex-col items-center gap-1.5 group">
                  <span className="size-12 rounded-full bg-paper/8 flex items-center justify-center transition group-hover:bg-paper/16">
                    <Icon name="link" size={20} />
                  </span>
                  <span className="text-caption text-smoke" aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
                </button>
              </li>
            </ul>

            <p className="text-footnote text-smoke truncate">{url.replace(/^https:\/\//, "")}</p>
          </>)}</SheetCloser>
        </Sheet>
      )}
    </>
  );
}

const SHARED_KEY = "mx_shared_page";

/** Opening the share sheet for your own page ticks "Share your page" on Your stage. */
function markShared() {
  try {
    localStorage.setItem(SHARED_KEY, "1");
  } catch {}
}

export function hasSharedPage() {
  try {
    return localStorage.getItem(SHARED_KEY) === "1";
  } catch {
    return false;
  }
}

function Mark({ id, size }: { id: keyof typeof BRAND_PATHS; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={BRAND_PATHS[id]} />
    </svg>
  );
}

function ShareIcon() {
  return (
    <Icon name="export" size={18} />
  );
}
