/** "Why you two" (#5): one plain line on each Today card saying what two musicians have in common. */

export type WhyInput = {
  /** Names of influences you both list, strongest first. */
  shared: string[];
  /** Days you both play, e.g. ["Thu", "Sat"]. */
  sharedDays?: string[];
  distanceMi?: number;
};

const DAY_NAME: Record<string, string> = { Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays", Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays" };

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/**
 * Only things both people actually told us. Nothing in common yet returns "", and the card
 * shows no line: an empty reason is better than a made-up one.
 */
export function whyYouTwo({ shared, sharedDays = [], distanceMi }: WhyInput): string {
  const parts: string[] = [];
  if (shared.length) parts.push(`you both love ${and(shared.slice(0, 2))}`);
  if (sharedDays.length) parts.push(`both free ${and(sharedDays.slice(0, 2).map((d) => DAY_NAME[d] ?? d))}`);
  if (!parts.length) return "";
  if (distanceMi != null) parts.push(`${Math.max(1, Math.round(distanceMi))} mi apart`);
  const line = parts.join(", ");
  return line[0].toUpperCase() + line.slice(1) + ".";
}
