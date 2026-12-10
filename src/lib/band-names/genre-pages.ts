import type { Genre } from "./wordlists.ts";

/**
 * Copy for /band-name-generator/<genre>. Each page targets "<genre> band name generator".
 * description is the search snippet (about 140-155 characters, says it's free); faqs are this
 * genre's own questions, shown above the shared ones; related links the matching blog posts.
 */
export type GenrePage = {
  genre: Genre;
  slug: string;
  label: string;
  h1: string;
  dek: string;
  description: string;
  intro: string;
  tips: string[];
  faqs: { q: string; a: string }[];
  related?: { href: string; label: string }[];
};

export const GENRE_PAGES: GenrePage[] = [
  {
    genre: "metal",
    slug: "metal",
    label: "Metal",
    h1: "Metal band name generator",
    dek: "Heavy, cold and a little ominous. Twelve metal band names at a time, checked against real bands.",
    description: "Free metal band name generator. Get 12 heavy, ominous names at a time, check each one against real bands, and let your band vote with one link.",
    intro: "Metal names lean on weight: iron, ash, crypts, forges and single hard words that look good in a jagged logo. Pick Dark as the vibe for doom and black metal, Gritty for thrash and sludge.",
    tips: ["One word names (Pyreward, Ironwake) are easiest to turn into a logo.", "Read it in a growl. If it still sounds like a name, keep it.", "Check that the logo version is still readable on a shirt from across a room."],
    faqs: [
      { q: "Should a metal band name be one word or two?", a: "Both work. One invented word (Pyreward, Ironwake) is easier to turn into a logo and to search for. Two words give you more room for an image, like Grave Orchard or Cinder Throne. Try both and see which one you can picture on a shirt." },
      { q: "What words make a metal band name sound heavy?", a: "Hard consonants and old, physical things: iron, ash, bone, crypts, forges, thrones. Avoid soft or cute words unless the joke is the point. Pick Dark as the vibe for doom and black metal names, Gritty for thrash and sludge." },
    ],
    related: [{ href: "/blog/types-of-metal", label: "the types of metal" }, { href: "/blog/metalcore", label: "what metalcore is" }],
  },
  {
    genre: "punk",
    slug: "punk",
    label: "Punk",
    h1: "Punk band name generator",
    dek: "Cheap, loud and a bit rude. Punk band names that fit on a hand-cut flyer.",
    description: "Free punk band name generator. Short, rude names that fit on a flyer, 12 at a time, each checked against real bands. Let the band vote with one link.",
    intro: "Punk names come from the street and the paperwork of a broke life: noise complaints, late fees, basements and safety pins. Short and sarcastic usually beats clever.",
    tips: ["If it would look right spray painted on a guitar case, you're close.", "Two words is the sweet spot for a sticker.", "Funny works in punk. Pick the Funny vibe for pop punk names."],
    faqs: [
      { q: "What makes a good punk band name?", a: "Short, a little sarcastic and pulled from everyday life: bills, landlords, noise complaints, bad jobs. If it would look right spray painted on a guitar case or photocopied on a flyer, you're close." },
      { q: "Can a punk band name be funny?", a: "Yes, and plenty of good ones are. Pick the Funny vibe for pop punk names. Just make sure it still works when you're 30 and someone reads it off a festival lineup." },
    ],
  },
  {
    genre: "rock",
    slug: "rock",
    label: "Rock",
    h1: "Rock band name generator",
    dek: "Amps, engines and open highways. Rock band names for bar stages and festival tents.",
    description: "Free rock band name generator. Names for bar stages and festival tents, 12 at a time, each checked against real bands. Let the band vote with one link.",
    intro: "Rock names borrow from motors, wires and places with a little rust on them. The classic shape is 'The' plus a plural, but a hard two-word name works just as well.",
    tips: ["Say it the way an announcer would: 'Please welcome… ' and see if it lands.", "Avoid names that sound like an existing classic rock band. The check helps.", "Retro as the vibe gives you a seventies feel."],
    faqs: [
      { q: "Should a rock band name start with The?", a: "It's the classic shape ('The' plus a plural), and it still works. A hard two-word name without 'The' works just as well and is easier to fit on a kick drum head. Say both out loud as if an announcer were introducing you." },
      { q: "How do I make a rock band name sound classic?", a: "Pick Retro as the vibe. You'll get names built from engines, wires, highways and small towns, which is where a lot of seventies rock names came from." },
    ],
    related: [{ href: "/blog/greatest-live-performances", label: "the greatest live performances" }],
  },
  {
    genre: "indie",
    slug: "indie",
    label: "Indie",
    h1: "Indie band name generator",
    dek: "Small, specific and a little odd. Indie band names that sound like a record you find by accident.",
    description: "Free indie band name generator. Small, odd, specific names, 12 at a time, each checked against real bands and Apple Music. Let the band vote with one link.",
    intro: "Indie names tend to be everyday objects and places seen sideways: postcards, attics, Sunday papers, borrowed things. Specific and quiet beats big and epic.",
    tips: ["Dreamy as the vibe suits shoegaze and bedroom pop.", "Small everyday phrases ('Library Fines', 'Meet Me Sunday') are the classic indie shape.", "Check the Instagram handle before you fall in love with it."],
    faqs: [
      { q: "What makes a good indie band name?", a: "Something small and specific seen a little sideways: an everyday object, a place, a phrase you overheard. Library Fines and Meet Me Sunday are the shape to aim for. Quiet usually beats epic." },
      { q: "Which vibe should I pick for shoegaze or bedroom pop?", a: "Dreamy. It leans on soft, hazy words that suit shoegaze, dream pop and bedroom pop. Retro gives you more of a sixties jangle feel." },
    ],
  },
  {
    genre: "country",
    slug: "country",
    label: "Country",
    h1: "Country band name generator",
    dek: "Dust, gravel roads and county lines. Country and Americana band names with some miles on them.",
    description: "Free country band name generator. Gravel roads and county lines, 12 names at a time, each checked against real bands. Let the band vote with one link.",
    intro: "Country names come from the land and the work: saddles, creeks, counties and long drives. Place names and 'The' plus a plural are both at home here.",
    tips: ["Add your home town or river as the word. It makes the name yours.", "Retro vibe gives you an old honky-tonk feel.", "Make sure it reads well on a festival poster in small type."],
    faqs: [
      { q: "What makes a good country band name?", a: "Words from the land and the work: creeks, counties, saddles, gravel roads, long drives. Place names are at home in country, and 'The' plus a plural still sounds right on a honky-tonk marquee." },
      { q: "How do I make a country band name my own?", a: "Type your home town, county or river into the word box and keep 'Put it in the name' on. A real place makes the name yours and gives local fans something to recognize." },
    ],
  },
  {
    genre: "folk",
    slug: "folk",
    label: "Folk",
    h1: "Folk band name generator",
    dek: "Woodsy, warm and handmade. Folk band names for duos, string bands and porch sessions.",
    description: "Free folk band name generator. Warm, woodsy names for duos and string bands, 12 at a time, each checked against real bands. Let the band vote on one link.",
    intro: "Folk names are gentle and natural: birds, orchards, meadows, fiddles and woven things. Names that sound like a place on an old map work well.",
    tips: ["Duos often use 'X & the Y'. Turn on a word to get those.", "Dreamy vibe suits indie folk.", "Read it out loud quietly. Folk names should sound good softly."],
    faqs: [
      { q: "What makes a good folk band name?", a: "Gentle, natural words: birds, orchards, meadows, fiddles and handmade things. Names that sound like a spot on an old map work well. Read it out loud quietly, because folk names should sound good softly." },
      { q: "How do folk duos usually name themselves?", a: "Many use both first names, or the 'X & the Y' shape. Type a word you like into the box to get names built around it, or pick Dreamy as the vibe for indie folk." },
    ],
    related: [{ href: "/blog/best-songwriting-duos", label: "the best songwriting duos" }],
  },
  {
    genre: "jazz",
    slug: "jazz",
    label: "Jazz",
    h1: "Jazz band name generator",
    dek: "Late sets and blue hours. Names for jazz trios, quartets and big bands.",
    description: "Free jazz band name generator. Names for trios, quartets and big bands, 12 at a time, each checked against real bands. Let the band vote with one link.",
    intro: "Jazz groups often go by the leader's name plus Trio or Quartet, or by a late-night image: blue hours, last sets, night porters. The generator mixes both.",
    tips: ["Put your own name in the word box for a leader-style name.", "Retro vibe gives you a fifties club feel.", "If you play weddings too, make sure it sounds right on a booking site."],
    faqs: [
      { q: "Should a jazz group use the leader's name?", a: "It's the most common choice: the leader's name plus Trio, Quartet or Orchestra. Type your name into the word box to see that shape. A late-night image name (Blue Hour, Last Set) works better if the lineup changes a lot." },
      { q: "Does a jazz band name need to work for weddings?", a: "If you take wedding and corporate gigs, yes. Make sure it reads well on a booking site and doesn't sound like a joke to a couple planning their day." },
    ],
  },
  {
    genre: "hip-hop",
    slug: "hip-hop",
    label: "Hip-hop",
    h1: "Hip-hop group name generator",
    dek: "Cyphers, corners and crates of records. Names for hip-hop crews and collectives.",
    description: "Free hip-hop group name generator. Names for crews and collectives, 12 at a time, each checked against real artists. Let the group vote with one link.",
    intro: "Hip-hop crew names come from the block and the craft: corners, cyphers, samplers and cassettes. Collective, Society and Tapes style endings are common.",
    tips: ["Your neighborhood as the word makes it local.", "Check that it's searchable. A plain English word gets buried.", "Gritty vibe suits boom bap, Dreamy suits lo-fi."],
    faqs: [
      { q: "What makes a good hip-hop crew name?", a: "Names from the block and the craft: corners, cyphers, samplers, cassettes, paper routes. Endings like Collective, Society and Tapes are common. Your neighborhood as the word makes it local." },
      { q: "How do I make sure fans can find our group?", a: "Avoid a plain English word on its own, because search results bury it. Check the name on streaming services and Instagram before you commit, not only with the check on this page." },
    ],
  },
  {
    genre: "electronic",
    slug: "electronic",
    label: "Electronic",
    h1: "Electronic band name generator",
    dek: "Signals, circuits and neon. Names for electronic acts, DJ duos and synth projects.",
    description: "Free electronic band name generator. Names for synth projects and DJ duos, 12 at a time, each checked against real artists. Let the band vote on one link.",
    intro: "Electronic names borrow from machines and light: relays, prisms, pulses and grids. Single invented words work especially well on streaming services.",
    tips: ["All lowercase suits electronic acts. Tick Stylized to see names that way.", "Short names fit better on a festival lineup.", "Make sure it isn't a gear brand. The check helps."],
    faqs: [
      { q: "Should an electronic act name be one word?", a: "Single invented words work especially well on streaming services and festival lineups, because they're easy to search and short to print. Tick Stylized to see names in all lowercase, which suits a lot of electronic acts." },
      { q: "How do I avoid a name that's already a gear brand?", a: "Run your shortlist through the Is it taken? check, then search the name with 'synth' or 'plugin' after it. Electronic names often collide with gear and software brands." },
    ],
    related: [{ href: "/blog/music-production-tools", label: "music production tools" }, { href: "/blog/home-studio-setup", label: "setting up a home studio" }],
  },
  {
    genre: "pop",
    slug: "pop",
    label: "Pop",
    h1: "Pop band name generator",
    dek: "Bright, shiny and easy to sing along to. Pop band names that fit on a lineup poster.",
    description: "Free pop band name generator. Bright, easy to spell names for a poster, 12 at a time, each checked against real bands. Let the band vote with one link.",
    intro: "Pop names are sweet and quick: candy colors, summers, mirrors and day trips. They should be easy to spell after hearing them once.",
    tips: ["Funny vibe gives you bubblegum names.", "Avoid odd spellings. Fans need to find you by search.", "Two syllables per word is easiest to chant."],
    faqs: [
      { q: "What makes a good pop band name?", a: "Sweet, quick and easy to spell after hearing it once: candy colors, summers, mirrors, day trips. If fans can't find you by typing what they heard, the name is costing you streams." },
      { q: "Can a pop band name be a little silly?", a: "Yes. Pick the Funny vibe for bubblegum names. Two syllables per word is easiest to chant from a crowd." },
    ],
  },
];

export const genrePage = (slug: string) => GENRE_PAGES.find((g) => g.slug === slug);
