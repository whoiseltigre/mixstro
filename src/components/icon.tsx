import { PHOSPHOR } from "./icon-paths";

/**
 * Every interface icon in the app comes from here, so they share one family and one line weight.
 *
 * - Phosphor's bold weight everywhere: its line matches our semibold labels, the way Apple pairs
 *   symbol weight with the text beside it.
 * - Big decorative icons (48px and up) use the regular weight, so the line doesn't get chunky.
 * - `solid` is only for the tab you're on (outline when off, solid when on), plus things that are
 *   always solid by convention, like play and pause.
 * - The few music marks Phosphor doesn't draw (bass clef, drum kit, violin, horn) are drawn below
 *   on its 256 grid with its bold line, round caps and round joins.
 */

const CUSTOM = {
  // A bass clef: the one symbol every bassist reads.
  "bass-clef": {
    line: ["M48 100c0-36 26-60 62-60 40 0 64 28 64 68 0 60-50 100-124 120"],
    dots: [[70, 100, 18], [210, 82, 14], [210, 138, 14]],
  },
  // A drum from the side with two sticks.
  drum: {
    line: ["M48 120c0 15 36 28 80 28s80-13 80-28-36-28-80-28-80 13-80 28Z", "M48 120v56c0 15 36 28 80 28s80-13 80-28v-56", "M108 104 60 36M148 104l48-68"],
    dots: [],
  },
  // A violin from the front: scroll, neck, waisted body, bridge.
  violin: {
    line: [
      "M128 18a14 14 0 0 1 14 14c0 8-6 13-14 13v39",
      "M128 84c-34 0-56 14-56 36 0 13 12 18 12 29s-22 18-22 44c0 30 28 42 66 42s66-12 66-42c0-26-22-33-22-44s12-16 12-29c0-22-22-36-56-36Z",
      "M128 84v100M110 188h36",
    ],
    dots: [],
  },
  // A trumpet from the side: mouthpiece, valves, bell.
  horn: {
    line: ["M24 128h16", "M40 104h112v48H40Z", "M80 104V72M112 104V72M68 64h24M100 64h24", "M152 112l72-40v112l-72-40"],
    dots: [],
  },
} as const;

export type IconName = keyof typeof PHOSPHOR | keyof typeof CUSTOM;

export function Icon({
  name,
  size = 20,
  solid = false,
  className,
  label,
}: {
  name: IconName;
  size?: number;
  /** Filled version: the selected tab, or a play/pause glyph. Falls back to the line icon. */
  solid?: boolean;
  className?: string;
  /** Leave empty when the button or link around it already has a label. */
  label?: string;
}) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  if (name in CUSTOM) {
    const c = CUSTOM[name as keyof typeof CUSTOM];
    return (
      <svg width={size} height={size} viewBox="0 0 256 256" className={className} {...a11y}>
        <g fill="none" stroke="currentColor" strokeWidth={size >= 48 ? 16 : 24} strokeLinecap="round" strokeLinejoin="round">
          {c.line.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {c.dots.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" />
        ))}
      </svg>
    );
  }
  const p: { b: readonly string[]; r?: readonly string[]; f?: readonly string[] } = PHOSPHOR[name as keyof typeof PHOSPHOR];
  const paths = (solid && p.f) || (size >= 48 && p.r) || p.b;
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" className={className} {...a11y}>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
