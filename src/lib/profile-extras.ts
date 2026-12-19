import { HIGHLIGHT_SELECT, SAMPLE_HIGHLIGHTS, SAMPLE_OPEN_TO, fromHighlightRow, sortHighlights, type Highlight, type HighlightRow } from "./highlights";
import { parseClip, type ParsedClip } from "./clips";
import type { Musician } from "./mock";
import { LINKS_MAX, SAMPLE_CLIPS, SAMPLE_LINKS, SAMPLE_RATE } from "./profile-links";
import { createClient } from "./supabase/server";

export type ProfileExtras = { openTo: string[]; highlights: Highlight[]; links: string[]; rate?: string; clips: ParsedClip[] };

const sample = (username: string): ProfileExtras => ({
  openTo: SAMPLE_OPEN_TO[username] ?? [],
  highlights: SAMPLE_HIGHLIGHTS[username] ?? [],
  links: SAMPLE_LINKS[username] ?? [],
  rate: SAMPLE_RATE[username],
  clips: (SAMPLE_CLIPS[username] ?? []).flatMap((u) => parseClip(u) ?? []),
});

/**
 * "Open to", highlights, links, starting price and songs for a profile page. Read separately
 * from the main profile query, so a hiccup here never breaks the rest of the page.
 */
export async function getProfileExtras(person: Musician): Promise<ProfileExtras> {
  if (person.sample) return sample(person.username);
  const supabase = await createClient();
  if (!supabase) return sample(person.username);
  const [{ data: p }, { data: h }, { data: c }] = await Promise.all([
    // "*" so the page keeps working before the links/rate columns exist.
    supabase.from("profiles").select("*").eq("id", person.id).maybeSingle<{ open_to?: string[]; links?: string[] | null; rate?: string | null }>(),
    supabase.from("highlights").select(HIGHLIGHT_SELECT).eq("profile_id", person.id).order("rank"),
    supabase.from("clips").select("url").eq("profile_id", person.id).eq("kind", "clip").order("id").limit(12),
  ]);
  return {
    openTo: p?.open_to ?? [],
    highlights: sortHighlights(((h ?? []) as HighlightRow[]).map(fromHighlightRow)),
    links: (p?.links ?? []).filter((u) => u.startsWith("https://")).slice(0, LINKS_MAX),
    rate: p?.rate?.trim() || undefined,
    clips: ((c ?? []) as { url: string }[]).flatMap((r) => parseClip(r.url) ?? []),
  };
}
