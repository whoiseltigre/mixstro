import type { Highlight } from "@/lib/highlights";
import { HIGHLIGHT_KINDS } from "@/lib/highlights";
import { openToLabels } from "@/lib/open-to";
import { LINK_LABEL, PAID_OPEN_TO, linkHost, linkKind, type LinkKind } from "@/lib/profile-links";
import { BRAND_PATHS } from "./brand-icons";

import { Icon, type IconName } from "@/components/icon";
/** "Open to: Joining a band · Session work", as soft colored chips under the name. */
export function OpenToChips({ ids, rate, className = "" }: { ids: string[]; rate?: string; className?: string }) {
  const items = openToLabels(ids);
  if (!items.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 text-subhead ${className}`}>
      <span className="text-smoke">Open to</span>
      {items.map((o) => (
        <span key={o.id} className="inline-flex items-center gap-1.5" style={{ color: o.color }}>
          <span className="size-1.5 rounded-full" style={{ background: o.color }} aria-hidden="true" />
          {o.label}
        </span>
      ))}
      {/* The starting price, so someone hiring knows before they ask. */}
      {rate && ids.some((id) => PAID_OPEN_TO.includes(id)) && <span className="text-paper font-semibold">{rate}</span>}
    </div>
  );
}

/** A row of tappable marks: Instagram, Spotify, YouTube… Links open outside the app. */
export function ProfileLinks({ links, className = "" }: { links: string[]; className?: string }) {
  if (!links.length) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {links.map((url) => {
        const kind = linkKind(url);
        const label = kind === "website" ? linkHost(url) : LINK_LABEL[kind];
        return (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            aria-label={label}
            title={label}
            className={`press glass h-11 rounded-full inline-flex items-center justify-center gap-2 ${kind === "website" ? "px-4 text-subhead font-semibold max-w-[220px]" : "w-11"}`}
          >
            <LinkMark kind={kind} />
            {kind === "website" && <span className="truncate">{label}</span>}
          </a>
        );
      })}
    </div>
  );
}

export function LinkMark({ kind, size = 18 }: { kind: LinkKind; size?: number }) {
  if (kind === "website")
    return (
      <Icon name="globe" size={size - 2} />
    );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={BRAND_PATHS[kind]} />
    </svg>
  );
}

/** Standout moments: a release, a notable show, press, an award. */
export function HighlightList({ items, title = "Highlights" }: { items: Highlight[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-title3 font-semibold tracking-[-0.01em]">{title}</h2>
      <ul className="flex flex-col rounded-card-lg bg-stage divide-y divide-paper/8">
        {items.map((h) => {
          const kind = HIGHLIGHT_KINDS.find((k) => k.id === h.kind) ?? HIGHLIGHT_KINDS[4];
          const inner = (
            <>
              <span
                className="size-10 rounded-2xl shrink-0 flex items-center justify-center"
                style={{ background: `color-mix(in srgb, ${kind.color} 18%, transparent)`, color: kind.color }}
                aria-hidden="true"
              >
                <KindIcon kind={h.kind} />
              </span>
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-callout font-semibold text-pretty">{h.title}</span>
                <span className="text-footnote text-smoke">{[kind.label, h.detail, h.year].filter(Boolean).join(" · ")}</span>
              </span>
              {h.url && (
                <Icon name="arrow-up-right" size={16} className="text-smoke shrink-0" />
              )}
            </>
          );
          return (
            <li key={h.id}>
              {h.url ? (
                <a href={h.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-paper/4">
                  {inner}
                </a>
              ) : (
                <div className="flex items-center gap-3 px-4 py-3.5">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function KindIcon({ kind }: { kind: Highlight["kind"] }) {
  const names: Record<string, IconName> = { release: "vinyl-record", show: "ticket", press: "newspaper", award: "medal" };
  return <Icon name={names[kind] ?? "star"} size={18} />;
}

