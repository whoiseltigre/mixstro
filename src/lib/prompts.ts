/**
 * Profile prompts (Dec 2026, after Hinge, Bumble and Tinder): up to three short answers that
 * show who you are as a musician. Stored in profiles.prompts as [{ q, a }].
 */

export type Prompt = { q: string; a: string };

export const MAX_PROMPTS = 3;
export const ANSWER_MAX = 160;

/** The questions to pick from. Written for musicians, never for dating. */
export const PROMPT_QUESTIONS = [
  "The song I could play forever",
  "The first song I ever learned",
  "My dream lineup",
  "The gig I'll never forget",
  "Worst gig I survived",
  "I'm looking for someone who",
  "My gear I'd save in a fire",
  "A band everyone should hear",
  "You'll find me practicing",
  "My guilty-pleasure cover",
  "The record that changed how I play",
  "After rehearsal, we're getting",
] as const;

/** Clean what came from the database or a form: known shape, trimmed, within limits. */
export function cleanPrompts(raw: unknown): Prompt[] {
  if (!Array.isArray(raw)) return [];
  const out: Prompt[] = [];
  for (const p of raw) {
    if (!p || typeof p !== "object") continue;
    const q = typeof (p as Prompt).q === "string" ? (p as Prompt).q.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    const a = typeof (p as Prompt).a === "string" ? (p as Prompt).a.replace(/\s+/g, " ").trim().slice(0, ANSWER_MAX) : "";
    if (q && a && !out.some((o) => o.q === q)) out.push({ q, a });
    if (out.length === MAX_PROMPTS) break;
  }
  return out;
}

/** The line a Connect on this answer carries, quoted above the note (connections.about). */
export function aboutPrompt(p: Prompt) {
  return `${p.q}: ${p.a}`.slice(0, 200);
}
