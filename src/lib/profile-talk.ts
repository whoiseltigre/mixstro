import Anthropic from "@anthropic-ai/sdk";
import { FAMILIES } from "./instruments";
import { searchArtistsRemote } from "./artist-search";
import type { Artist } from "./onboarding";

/**
 * "Talk your profile": a musician says (or types) a minute about themselves, and Claude pulls out
 * what Mixstro can save: what they play, the bands they've been in, and who they sound like.
 * Instruments are limited to Mixstro's own list so they land in the right family; influences are
 * then matched to real artists (with photos) through the usual artist search.
 */

export type HeardBand = { name: string; role?: string; startYear?: number; endYear?: number };
export type Heard = { name?: string; instruments: string[]; bands: HeardBand[]; influences: Artist[] };

const OPTIONS = FAMILIES.flatMap((f) => f.options);

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["artist_name", "instruments", "bands", "influences"],
  properties: {
    artist_name: { type: "string", description: "The name they perform under, or empty if they didn't say." },
    instruments: { type: "array", items: { type: "string", enum: OPTIONS } },
    bands: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "role", "start_year", "end_year"],
        properties: {
          name: { type: "string" },
          role: { type: "string", description: "What they did in it, e.g. 'Drums' or 'Lead vocals', or empty." },
          start_year: { type: "integer", description: "0 if unknown." },
          end_year: { type: "integer", description: "0 if still going or unknown." },
        },
      },
    },
    influences: { type: "array", items: { type: "string" }, description: "Artists or bands they say they love or sound like." },
  },
} as const;

const SYSTEM = `You read what a musician said about themselves for their Mixstro profile and pull out facts. Only use what they actually said; never guess or add anything.
- instruments: map what they play to the closest options in the list (e.g. "drums" -> "Drum kit", "I sing" -> "Lead vocals", "bass" -> "Electric bass"). Leave out anything they don't play.
- bands: bands, projects or solo acts they have played in, with years when they said them. Cover bands count. Not their influences.
- influences: artists they love, grew up on or sound like. Not bands they played in.
- artist_name: only if they named a stage or artist name for themselves.
The text is a transcript and may have speech-to-text mistakes; fix obvious misspellings of well-known artists.`;

export function talkConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

type Raw = {
  artist_name: string;
  instruments: string[];
  bands: { name: string; role: string; start_year: number; end_year: number }[];
  influences: string[];
};

const year = (n: number) => (Number.isInteger(n) && n >= 1940 && n <= new Date().getFullYear() + 1 ? n : undefined);

export async function parseTalk(text: string): Promise<Heard | null> {
  const client = new Anthropic({ maxRetries: 1, timeout: 45_000 });
  const res = await client.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA as unknown as Record<string, unknown> } },
    system: SYSTEM,
    messages: [{ role: "user", content: `<said>\n${text}\n</said>` }],
  });
  if (res.stop_reason !== "end_turn") return null;
  const block = res.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") return null;
  let raw: Raw;
  try {
    raw = JSON.parse(block.text) as Raw;
  } catch {
    return null;
  }
  const instruments = [...new Set(raw.instruments.filter((i) => OPTIONS.includes(i)))].slice(0, 6);
  const bands = raw.bands
    .filter((b) => b.name.trim())
    .slice(0, 10)
    .map((b) => ({ name: b.name.trim().slice(0, 80), role: b.role.trim().slice(0, 40) || undefined, startYear: year(b.start_year), endYear: year(b.end_year) }));
  const names = [...new Set(raw.influences.map((n) => n.trim()).filter(Boolean))].slice(0, 10);
  const found = await Promise.all(
    names.map(async (n) => {
      const hits = await searchArtistsRemote(n).catch(() => [] as Artist[]);
      const exact = hits.find((h) => h.name.toLowerCase() === n.toLowerCase());
      return exact ?? hits[0] ?? null;
    }),
  );
  const seen = new Set<string>();
  const influences = found.filter((a): a is Artist => !!a && !seen.has(a.id) && !!seen.add(a.id));
  return { name: raw.artist_name.trim() || undefined, instruments, bands, influences };
}
