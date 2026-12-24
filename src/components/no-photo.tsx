import { InstrumentIcon } from "@/components/instrument-icon";
import { familyOf } from "@/lib/instruments";

/**
 * Your own page before you add a photo: a warm wash in your instrument's color with its icon,
 * instead of a big gray letter that makes the page look empty.
 */
export function NoPhoto({ instrument, iconSize = 120 }: { instrument?: string; iconSize?: number }) {
  const family = instrument ? familyOf(instrument) : undefined;
  const hue = family?.hue ?? "var(--color-tungsten)";
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center"
      style={{ background: `radial-gradient(110% 80% at 50% 10%, color-mix(in srgb, ${hue} 45%, transparent), transparent 75%), var(--color-riser)`, color: hue }}
    >
      {family && (
        <span className="opacity-70">
          <InstrumentIcon family={/electric guitar/i.test(instrument ?? "") ? "ElectricGuitar" : family.id} size={iconSize} />
        </span>
      )}
    </span>
  );
}
