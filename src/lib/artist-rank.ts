/**
 * How artist search results are ordered (no network, so it can be tested on its own).
 * Artist ids are a slug of the name on every provider, so hits from two providers merge by id.
 */
export type Ranked = { id: string; name: string; image?: string; fans?: number };

/** "The Beatles", "beatles!" and "Béatles" all become "beatles". */
function norm(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/^the /, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Providers rank by fuzzy spelling, so "La Roux" could beat an exact "Ameroux". We rank ourselves:
 * exact name, then names starting with what you typed, then a word starting with it, then names
 * containing it, and only then sound-alikes. Fame can lift an artist past a closer spelling, though:
 * someone typing "radio" wants Radiohead, not an unknown act named Radio, so each step down costs
 * about 30 times the fans. Sound-alikes are dropped when there are already a few real hits.
 */
export function rankArtists<T extends Ranked>(term: string, all: T[]): T[] {
  const q = norm(term);
  if (!q) return all;
  const list = dropLookalikes(q, dropSpinoffs(q, all));
  const tier = (name: string) => {
    const n = norm(name);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.split(" ").some((w) => w.startsWith(q))) return 2;
    if (n.includes(q) || n.replace(/ /g, "").includes(q.replace(/ /g, ""))) return 3;
    return 4;
  };
  const scored = list.map((a, i) => ({ a, t: tier(a.name), i, score: Math.log10((a.fans ?? 0) + 1) - 1.5 * tier(a.name) }));
  scored.sort((x, y) => (x.t === 4) !== (y.t === 4) ? x.t - y.t : y.score - x.score || x.t - y.t || x.i - y.i);
  // Count real hits before spinoffs were dropped: "metallica" had plenty, so no sound-alikes.
  const strong = all.filter((a) => tier(a.name) < 4).length;
  return scored.filter((x) => x.t < 4 || strong < 3).map((x) => x.a);
}

/**
 * Providers list every collab, tribute act and cover channel as its own artist, so "metallica" came
 * back as Metallica, Metallica Tribute Band, Metallica's Robert Trujillo, SaD - Symphony and Metallica...
 * When you're clearly typing one artist's name, drop names that only wrap that artist ("Bad Bunny &
 * Arcangel", "DJ Radiohead", "Beyoncé & Shakira") when they are smaller than that artist. Typing the
 * other name too ("bad bunny arcangel") brings them back, and bigger acts like "Paul Simon" always stay.
 */
export function dropSpinoffs<T extends Ranked>(q: string, list: T[]): T[] {
  const names = list.map((a) => norm(a.name));
  const has = (outer: string, inner: string) => ` ${outer} `.includes(` ${inner} `);
  // Bigger artists first: more fans, or earlier in the provider's own order when there are no counts.
  const bigger = (j: number, i: number) => (list[j].fans ?? 0) > (list[i].fans ?? 0) || ((list[j].fans ?? 0) === (list[i].fans ?? 0) && j < i);
  return list.filter((_, i) => {
    const n = names[i];
    // Dropped when a bigger artist whose name holds what you typed sits whole inside this name.
    return !names.some((core, j) => j !== i && core !== n && core.includes(q) && has(n, core) && bigger(j, i));
  });
}

/** Apple's hits first (their photos and spelling win), each with Deezer's fan count; then Deezer-only hits. */
export function mergeHits(apple: Ranked[], deezer: Ranked[]): Ranked[] {
  const fans = new Map(deezer.map((d) => [d.id, d]));
  const merged: Ranked[] = apple.map((a) => ({ ...a, image: a.image ?? fans.get(a.id)?.image, fans: fans.get(a.id)?.fans }));
  const have = new Set(merged.map((a) => a.id));
  return [...merged, ...deezer.filter((d) => !have.has(d.id))];
}


/**
 * Streaming catalogs also hold uploads that borrow a famous name: "radiohead" brought back
 * Radiohead, "Radio Head" and "BeccaDaRadioheadGirl" side by side, and nothing said which was real.
 * When what you typed is a big artist's exact name, drop tiny acts whose name is that name with
 * the spaces moved or something stuck on. Unknown fan counts count as tiny.
 */
export function dropLookalikes<T extends Ranked>(q: string, list: T[]): T[] {
  const squash = (s: string) => norm(s).replace(/ /g, "");
  const top = list.find((a) => norm(a.name) === q && (a.fans ?? 0) >= 50_000);
  if (!top) return list;
  const key = squash(top.name);
  return list.filter((a) => a === top || !squash(a.name).includes(key) || (a.fans ?? 0) >= Math.max(5_000, (top.fans ?? 0) / 100));
}
