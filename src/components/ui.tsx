import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { Icon } from "@/components/icon";
export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

const LOGO_POINTS =
  "4.43 12.84 4.27 12.84 12 20.57 16.89 15.68 19.28 15.68 12 22.95 2.28 13.23 1.05 12 1.9 11.15 4.94 11.15 7.57 12.9 10.05 9.6 11.86 13.72 13.82 7.28 16.97 13.59 18.98 13.59 20.57 12 12 3.43 4.68 10.75 2.29 10.75 12 1.05 22.95 12 19.68 15.28 15.93 15.28 14.2 11.82 12.15 18.57 9.67 12.92 7.96 15.19 4.43 12.84";

export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="0.25" strokeLinejoin="round" aria-hidden="true" className={className}>
      <polygon points={LOGO_POINTS} />
    </svg>
  );
}

/** Final lockup: diamond mark + lowercase "mixstro" in Outfit 550. `size` is the font size. */
export function Wordmark({ size = 24 }: { size?: number }) {
  const icon = Math.round(size * 0.95);
  return (
    <span role="img" aria-label="Mixstro" className="inline-flex items-center" style={{ gap: icon * 0.24 }}>
      <LogoMark size={icon} />
      <span
        aria-hidden="true"
        className="font-wordmark leading-none"
        style={{ fontSize: size, fontWeight: 550, letterSpacing: "-0.025em", transform: "translateY(-0.1em)" }}
      >
        mixstro
      </span>
    </span>
  );
}

type Variant = "primary" | "glass" | "danger" | "gel";
/** lg (56) for the main action on a screen, md (48) inside cards and sheets, sm (44) for inline actions. Never smaller: 44 is the tap minimum. */
type Size = "lg" | "md" | "sm";

/** Every button: a finger-sized pill that dips the instant it's pressed and springs back (`press`). */
const core =
  "press rounded-full flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 hover:shadow-lift active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper motion-reduce:transform-none disabled:pointer-events-none";
const sizes: Record<Size, string> = {
  lg: "h-14 w-full text-body-lg",
  md: "h-12 px-6 text-body",
  sm: "h-11 px-5 text-callout",
};
const base = `${core} ${sizes.lg} disabled:opacity-40`;

/**
 * A size's height, width, padding and type, minus whatever the caller's className sets itself.
 * `cx` only joins class names, so `h-12` next to the size's `h-14` used to lose silently
 * (CSS order decides), leaving buttons that were meant to match at different heights.
 */
const GROUPS = [/^!?h-/, /^!?w-/, /^!?px-/, /^!?text-(caption2?|footnote|subhead|callout|body(-lg)?|title(\d|-lg)|display(-sm|-md|-lg)?|hero)$/];
function sized(size: Size, className?: string) {
  const own = (className ?? "").split(/\s+/).filter((c) => c && !c.includes(":"));
  return sizes[size]
    .split(" ")
    .filter((c) => !GROUPS.some((g) => g.test(c) && own.some((o) => g.test(o))))
    .join(" ");
}
/** Class names for a button, for the rare element that can't be a `Button` (a label, a summary). */
export function buttonClass(variant: Exclude<Variant, "gel"> = "primary", size: Size = "lg", className?: string) {
  return cx(core, sized(size, className), variants[variant], className);
}
const variants: Record<Exclude<Variant, "gel">, string> = {
  // Not ready yet: a quiet clear pill, not a dimmed white one (which read as a dirty grey-brown).
  primary: "bg-paper text-ink font-semibold hover:bg-white disabled:bg-paper/10 disabled:text-paper/45 disabled:font-medium",
  glass: "glass text-paper font-medium hover:bg-paper/10 disabled:opacity-40",
  danger: "bg-danger text-paper font-semibold hover:bg-[#ff6159] disabled:opacity-40",
};

/**
 * The one button. Paper is the primary action, glass the secondary, danger for destructive ones.
 * "gel" adds the gel rim and is reserved for two moments only: Connect, and a new connection
 * (`npm run lint:design` enforces the list).
 */
export function Button({
  variant = "primary",
  size = "lg",
  className,
  wide,
  children,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; /** Fill the row it sits in (lg always does). */ wide?: boolean }) {
  if (variant === "gel") {
    return (
      <div className={cx("gel-rim rounded-full", size === "lg" ? "w-full" : wide && "flex-1")}>
        <button data-haptic="tap" {...props} className={cx(core, sized(size, className), variants.primary, size === "lg" && !/(^|\s)h-/.test(className ?? "") && "h-[53px]", "w-full", className)}>
          {children}
        </button>
      </div>
    );
  }
  return (
    <button data-haptic="tap" {...props} className={cx(core, sized(size, className), variants[variant], wide && "flex-1", className)}>
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "lg",
  className,
  children,
  reload,
  ...props
}: ComponentProps<typeof Link> & { variant?: Exclude<Variant, "gel">; size?: Size; /** A full page load instead of an in-app navigation. */ reload?: boolean }) {
  const cls = cx(core, sized(size, className), variants[variant], className);
  if (reload && typeof props.href === "string") {
    return (
      <a data-haptic="tap" href={props.href} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <Link data-haptic="tap" {...props} className={cls}>
      {children}
    </Link>
  );
}

/**
 * The one switch. Its "on" color is the --toggle-on token, so it is the same everywhere.
 * Pass `label` when there is no visible text next to it.
 */
export function Toggle({
  on,
  onChange,
  label,
  disabled,
  className,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      data-haptic="select"
      onClick={() => onChange(!on)}
      className={cx("hit-slop relative w-[51px] h-[31px] rounded-full shrink-0 transition-colors duration-(--duration-quick) disabled:opacity-40", className)}
      style={{ background: on ? "var(--toggle-on)" : "rgb(245 241 236 / 0.2)" }}
    >
      <span
        aria-hidden="true"
        className={cx("absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow transition-transform duration-(--duration-base) ease-spring-snappy", on && "translate-x-[20px]")}
      />
    </button>
  );
}

/** A row with a label on the left and the switch on the right; the whole row is the tap target. */
export function ToggleRow({ on, onChange, children, disabled }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (!disabled && !(e.target as HTMLElement).closest("button")) onChange(!on);
      }}
      className="field flex items-center justify-between gap-3 min-h-[52px] px-4 py-2 cursor-pointer"
    >
      <span className="text-body-lg">{children}</span>
      <Toggle on={on} onChange={onChange} disabled={disabled} label={typeof children === "string" ? children : undefined} />
    </div>
  );
}

/**
 * The one play button: a Paper icon on a glass circle, Tungsten only while it's playing.
 * `size` is the visible circle; the tap area is always at least 44px.
 */
export function PlayButton({
  playing,
  size = 44,
  label,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & { playing?: boolean; size?: number; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label ?? (playing ? "Pause" : "Play")}
      data-haptic="tap"
      {...props}
      className={cx("press hit-slop relative rounded-full flex items-center justify-center shrink-0", playing ? "bg-tungsten text-ink" : "glass text-paper", className)}
      style={{ width: size, height: size, ...props.style }}
    >
      <PlayGlyph playing={playing} size={Math.round(size * 0.36)} />
    </button>
  );
}

/** The play/pause mark on its own, for places where the whole row is the button. */
export function PlayGlyph({ playing, size = 14 }: { playing?: boolean; size?: number }) {
  return playing ? (
    <Icon name="pause" size={size} solid />
  ) : (
    <Icon name="play" size={size} solid />
  );
}

/** A multi-line text field with the same look as `Field`. */
export function TextArea({ label, hint, id, className, ...props }: ComponentProps<"textarea"> & { label?: string; hint?: string; id: string }) {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={id} className="text-footnote font-semibold text-smoke">
          {label}
        </label>
      )}
      <textarea id={id} {...props} className={cx("field px-4 py-3 text-body-lg leading-[1.45] resize-none", className)} />
      {hint && <p className="text-caption text-smoke">{hint}</p>}
    </div>
  );
}

/** The gear that opens Settings; lives top right on your own profile. */
export function GearIcon({ size = 20 }: { size?: number }) {
  return (
    <Icon name="gear-six" size={size} />
  );
}

export function PencilIcon({ size = 16 }: { size?: number }) {
  return (
    <Icon name="pencil-simple" size={size} />
  );
}

export function Chip({
  selected,
  children,
  className,
  ...props
}: ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-haptic="select"
      {...props}
      className={cx(
        "press h-11 px-4 rounded-full text-callout inline-flex items-center gap-1.5 border",
        selected ? "bg-paper text-ink border-paper font-semibold" : "border-paper/25 text-paper",
        className,
      )}
    >
      {selected && <CheckIcon size={14} />}
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  id,
  className,
  problem,
  ...props
}: ComponentProps<"input"> & { label: string; hint?: string; /** The hint is something to fix, not a tip. */ problem?: boolean; id: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-footnote font-semibold text-smoke">
        {label}
      </label>
      <input
        id={id}
        {...props}
        className={cx(
          "field h-[52px] px-4 text-body-lg",
          className,
        )}
      />
      {hint && <p role={problem ? "alert" : undefined} className={cx("text-caption", problem ? "text-danger-soft font-medium" : "text-smoke")}>{hint}</p>}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="text-footnote font-semibold text-smoke">{children}</h2>;
}

/**
 * A section's title, like Apple Music's "Recently Played ›": the title itself is the link to the
 * full list, with a small chevron, instead of a separate "See all" on the right.
 */
export function SectionTitle({ id, href, children }: { id?: string; href?: string; children: ReactNode }) {
  const text = "text-title3 md:text-title2 font-semibold tracking-[-0.01em]";
  return (
    <h2 id={id} className="px-5 md:px-0">
      {href ? (
        <Link href={href} className={cx("press -my-2 py-2 inline-flex items-center gap-1", text)}>
          {children}
          <span className="text-smoke translate-y-px">
            <ChevronRight size={20} />
          </span>
        </Link>
      ) : (
        <span className={text}>{children}</span>
      )}
    </h2>
  );
}

export function BackButton({ href, onClick }: { href?: string; onClick?: () => void }) {
  const icon = <ChevronLeft />;
  const cls = "hit-slop relative glass size-10 rounded-full flex items-center justify-center shrink-0";
  return href ? (
    <Link href={href} aria-label="Back" className={cls}>
      {icon}
    </Link>
  ) : (
    <button type="button" aria-label="Back" onClick={onClick} className={cls}>
      {icon}
    </button>
  );
}

export function ChevronLeft({ size = 20 }: { size?: number }) {
  return (
    <Icon name="caret-left" size={size} />
  );
}

export function ChevronRight({ size = 18 }: { size?: number }) {
  return (
    <Icon name="caret-right" size={size} />
  );
}

export function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <Icon name="check" size={size} />
  );
}

export function AppleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8s-1.8-.8-3-.8C7 7.2 5.5 8.1 4.7 9.6c-1.7 2.9-.4 7.2 1.2 9.5.8 1.1 1.7 2.4 2.9 2.4s1.6-.8 3-.8 1.8.8 3 .8 2-1.1 2.8-2.3c.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-.9-2.5-4zM14.2 5.5c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3z" />
    </svg>
  );
}

/** Google's standard four-colour "G", unmodified per their branding guidelines. */
export function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** The verified check (#10). Shown next to a name once the profile is tied to a Google account. */
export function VerifiedMark({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <Icon name="seal-check" size={size} solid className={cx("shrink-0", className)} label="Verified" />
  );
}

/**
 * Google's own "Continue with Google" button (dark theme): #131314 fill, #8E918F stroke,
 * #E3E3E3 Roboto Medium label, the full-colour G on the left. Pill shape is one of their approved shapes.
 */
/** Google's own button spec: dark by default, light where it is the screen's main action. */
export function GoogleButton({ className, theme = "dark", ...props }: ComponentProps<"button"> & { theme?: "dark" | "light" }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        base,
        theme === "light"
          ? "bg-[#FFFFFF] border border-[#747775] text-[#1F1F1F] text-body font-medium gap-3 hover:bg-[#F2F2F2]"
          : "bg-[#131314] border border-[#8E918F] text-[#E3E3E3] text-body font-medium gap-3 hover:bg-[#1f1f20] hover:border-[#E3E3E3]",
        className,
      )}
      style={{ fontFamily: "var(--font-roboto), Roboto, Arial, sans-serif" }}
    >
      <GoogleIcon size={20} /> Continue with Google
    </button>
  );
}
