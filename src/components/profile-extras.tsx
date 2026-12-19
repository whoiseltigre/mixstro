import type { Highlight } from "@/lib/highlights";
import { HIGHLIGHT_KINDS } from "@/lib/highlights";
import { openToLabels } from "@/lib/open-to";
import { LINK_LABEL, PAID_OPEN_TO, linkHost, linkKind, type LinkKind } from "@/lib/profile-links";
import { BRAND_PATHS } from "./brand-icons";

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
      <svg width={size - 2} height={size - 2} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
      </svg>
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
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-smoke shrink-0" aria-hidden="true">
                  <path d="M7 17 17 7M8 7h9v9" />
                </svg>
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
  const p = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "release":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case "show":
      return (
        <svg {...p}>
          <path d="M4 20h16M6 20V9l6-5 6 5v11" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case "press":
      return (
        <svg {...p}>
          <path d="M5 4h11v16H5zM16 8h3v10a2 2 0 0 1-2 2" />
          <path d="M8 8h5M8 12h5M8 16h3" />
        </svg>
      );
    case "award":
      return (
        <svg {...p}>
          <circle cx="12" cy="9" r="5" />
          <path d="m9 13-1.5 8L12 19l4.5 2L15 13" />
        </svg>
      );
    default:
      return (
        <svg {...p}>
          <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />
        </svg>
      );
  }
}
