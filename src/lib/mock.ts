import type { Prompt } from "./prompts";
import { CATALOG } from "./artists";
import type { Artist } from "./onboarding";

/** Sample musicians and posts so the app is explorable before real data exists. */

export type Musician = {
  /** Profile id; the username for sample musicians. */
  id: string;
  username: string;
  name: string;
  instrument: string;
  genres: string;
  neighborhood: string;
  distanceMi?: number;
  photo: string | null;
  photoAlt: string;
  influences: Artist[];
  shared: Artist[];
  commitment: string;
  /** A sample musician shown while Mixstro is small. */
  sample?: boolean;
  /** True when their commitment level matches yours. */
  sameCommitment?: boolean;
  /** Days you both play, e.g. ["Thu"]. */
  sharedDays?: string[];
  /** profiles.last_active_at, for the "Active this week" badge. */
  lastActiveAt?: string;
  /** Tied to a Google account (profiles.verified_at). */
  verified?: boolean;
  /** "Remote collabs" is on in their Open to: they show at any distance. */
  remote?: boolean;
  /** "Usually replies within a day", from how they answer Connects. Missing until there's enough to say. */
  replyLabel?: string;
  /** They've left most Connects unanswered lately: ranked lower, never labelled. */
  slowToReply?: boolean;
  lookingFor: string;
  /** "About me": a short line in their own words. */
  bio?: string;
  /** Prompt answers ("The song I could play forever…"), up to three. */
  prompts?: Prompt[];
  /** For search filters. Samples fall back to `instrument` and `genres`. */
  instruments?: string[];
  genreList?: string[];
  goals?: string[];
  bands: { name: string; years: string; role: string; photo: string }[];
};

const byName = (names: string[]) => names.map((n) => CATALOG.find((a) => a.name === n)!).filter(Boolean);

export const ME_INFLUENCES = byName(["Phoebe Bridgers", "The National", "Big Thief", "Wilco", "Radiohead", "Bon Iver"]);

export const MUSICIANS: Musician[] = [
  {
    id: "eli",
    sample: true,
    username: "eli",
    name: "Eli Navarro",
    instrument: "Guitar",
    genres: "Indie rock",
    neighborhood: "Silver Lake",
    distanceMi: 3,
    photo: "/photos/eli-stage.jpg",
    photoAlt: "Eli playing guitar on stage under warm beams",
    influences: byName(["Phoebe Bridgers", "The National", "Big Thief", "Wilco", "Arctic Monkeys", "The Strokes"]),
    shared: byName(["Phoebe Bridgers", "The National", "Big Thief", "Wilco"]),
    commitment: "Gigs monthly",
    sameCommitment: true,
    lookingFor: "Looking for a bassist",
    prompts: [
      { q: "The song I could play forever", a: "\u201cMarquee Moon.\u201d Ten minutes of two guitars talking to each other." },
      { q: "I'm looking for someone who", a: "Shows up with the parts learned and isn't afraid to say a song isn't working." },
    ],
    bands: [{ name: "Night Shift", years: "2022 to now", role: "Guitar, vocals", photo: "/photos/rock-red.jpg" }],
  },
  {
    id: "maya",
    sample: true,
    username: "maya",
    name: "Maya Torres",
    bio: "Bass player, ten years in. Pocket first, solos never. Looking for a drummer who listens.",
    prompts: [{ q: "The record that changed how I play", a: "Voodoo by D\u2019Angelo. Pino Palladino taught me to play behind the beat." }],
    instrument: "Bass",
    genres: "Neo-soul, funk",
    neighborhood: "Echo Park",
    distanceMi: 4,
    photo: "/photos/bass-blue.jpg",
    photoAlt: "Maya's hands on a bass under blue stage light",
    influences: byName(["Thundercat", "Khruangbin", "D'Angelo", "Hiatus Kaiyote", "Esperanza Spalding", "Bon Iver"]),
    shared: byName(["Bon Iver"]),
    commitment: "Weekly",
    lookingFor: "Looking for a drummer",
    bands: [
      { name: "Low Tide Trio", years: "2021 to now", role: "Bass, backing vocals", photo: "/photos/rock-red.jpg" },
      { name: "Session work", years: "2019 to 2021", role: "Session bass", photo: "/photos/gretsch.jpg" },
    ],
  },
  {
    id: "jonah",
    sample: true,
    username: "jonah",
    name: "Jonah Reyes",
    instrument: "Guitar",
    genres: "Folk, ambient",
    neighborhood: "Highland Park",
    distanceMi: 6,
    photo: "/photos/acoustic-amber.jpg",
    photoAlt: "Acoustic guitarist under amber lights",
    influences: byName(["Bon Iver", "Big Thief", "Fleetwood Mac", "Mitski", "Japanese Breakfast"]),
    shared: byName(["Bon Iver", "Big Thief"]),
    commitment: "Just for fun",
    lookingFor: "Looking for a co-writer",
    bands: [],
  },
];

export const findMusician = (u: string) => MUSICIANS.find((m) => m.username === u);

/**
 * `where` is the Los Angeles place the signed-out demo shows. A signed-in musician sees the
 * post without it (`anywhere` in its place, when set): an example shouldn't name a city they don't live in.
 */
export const BOARD: { id: number; photo: string; alt: string; kind: string; title: string; where: string; anywhere?: string; meta: string; details: string; foot: string; isNew: boolean; author: string }[] = [
  { id: 1, photo: "/photos/bass-blue.jpg", alt: "Bassist on stage", kind: "Band seeking", title: "Drummer for neo-soul trio", where: "Echo Park", meta: "Gigs monthly · Paid", details: "We gig about once a month and rehearse Thursday nights. Into D'Angelo and Hiatus Kaiyote. Pocket matters more than chops.", foot: "6 musicians interested", isNew: true, author: "maya" },
  { id: 2, photo: "/photos/gretsch.jpg", alt: "Guitarist playing a Gretsch", kind: "Session", title: "Rhythm guitar for an EP", where: "Studio City", meta: "3 days · $300/day", details: "Five songs, tracked live over three days. Charts are ready. Clean, steady rhythm parts, think Wilco.", foot: "Closes Friday", isNew: false, author: "eli" },
  { id: 3, photo: "/photos/acoustic-amber.jpg", alt: "Acoustic guitarist under amber lights", kind: "Collab", title: "Co-writer, folk and ambient", where: "Remote or LA", anywhere: "Remote", meta: "Just for fun", details: "I have a folder of half-finished songs and no deadlines. Send a voice memo and I'll send one back.", foot: "2 musicians interested", isNew: false, author: "jonah" },
  { id: 4, photo: "/photos/rock-red.jpg", alt: "Rock guitarist on stage", kind: "Band seeking", title: "Lead singer, glam rock", where: "Burbank", meta: "Touring 2027", details: "Four-piece with a record done and dates booked for next year. We need a front person who likes a crowd.", foot: "11 musicians interested", isNew: false, author: "eli" },
];

export const THREADS = [
  { id: "eli", with: "eli", preview: "We have a rehearsal space downtown. Want to come play Thursday?", time: "7:42 PM", unread: true },
  { id: "maya", with: "maya", preview: "Voice note · 0:31", time: "Tue", unread: false },
];

const UUID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;
/**
 * What to call someone in a button or greeting ("Connect with …"). Real profiles store only the
 * first name they typed, so use all of it ("Mary Kate"); sample musicians carry a full name.
 */
export function callName(m: { id?: string; name: string; sample?: boolean }) {
  return !m.sample && m.id && UUID_ID.test(m.id) ? m.name.trim() : m.name.split(" ")[0];
}
