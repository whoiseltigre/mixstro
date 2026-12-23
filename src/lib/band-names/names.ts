/**
 * Hand-written band names, by genre and by vibe. These carry the generator: real band names
 * are found phrases, odd specific objects, places and small scenes, not random word mashups.
 *
 * Rules for adding names: say it out loud; it should sound like a band someone already likes.
 * No respellings, no two nouns glued together unless it reads as one word (Pyreward, Anvilborn),
 * no well-known band names, and nothing the `clean` filter rejects. Names are split on "|".
 * Every name here was checked against Apple Music and MusicBrainz in Dec 2026 and taken ones were
 * dropped (about four in ten were real artists). Run a new name through "Is it taken?" before adding it.
 */

const list = (s: string) => s.split("|").map((n) => n.trim()).filter(Boolean);

export type GenreWords = {
  /** Complete names. Most of every batch comes from here. */
  names: string[];
  /** "The <adj> <plural>": every adjective must work with every plural. */
  adj: string[];
  plural: string[];
  /** Endings for a word you type: "<Word> Revival", "<Word>grave" (glued when it starts lowercase). */
  suffix: string[];
};

export const GENRE_WORDS = {
  rock: {
    names: list(`Copper Engine|Gasoline Choir|Rust Belt Saints|Highway Static|Red Line Radio|Twin Exhaust|Blacktop Prophets|Smoke Signal Club|Rattlesnake Radio|Electric Barn|Overdrive Union|Muscle Car Gospel|Neon Diner|Iron Horse Social|Jukebox Rebels|The Roadhouse Kings|Cherry Bomb Social|Rusted Chrome|Bonfire Avenue|Wild Engines|Heavy Weather Club|Motor City Ghosts|Copper Sun|Exit Wound Radio|The Amp Thieves|Feedback Loop|Blown Speaker|Rear View Revival|Riverside Riot|Crooked Lightning|Six Lane Gospel|Cold Engine|Tin Can Thunder|Sunset Mechanics|Two Lane Sermon|Cracked Windshield Choir|Mufflerheads|Hood Ornament|Third Gear Gospel|Parking Brake Social|The Gearbox Prophets|Oil Change Hymnal|Chrome Hubcap Choir|The Overpass Kings|Pistons at Dawn|Radiator Steam|The Busted Taillights|Grease Monkey Union|Exit 49|The Tow Truck Saints|Ignition Sermon|Backseat Thunder|The Burnout Brothers|Copper Wire Gospel|Speed Trap Social|The Odometer|Fender Bender Choir|Dirt Lot Revival|The Rattling Hubcaps|Long Haul Hymnal|Wrench & Ruin|Midnight Tire Shop`),
    adj: list(`Midnight|Loose|Wild|Electric|Rusty|Highway|Gravel|Burning|Restless|Neon|Copper|Thunder`),
    plural: list(`Motors|Saints|Wildcats|Pistons|Kings|Prophets|Ramblers|Engines|Rebels|Outlaws|Headlights|Strays|Drifters|Sparks|Mechanics`),
    suffix: list(`Highway|Motors|Revival|Overdrive|Radio|Engine|Kings|Union|Riot|Static`),
  },
  indie: {
    names: list(`Parking Receipt|Sunday Paper|Pocket Pigeon|Sunday Practice|Copper Season|Call Again in June|Meet Me Sunday|Low Tide Choir|Library Fines|Attic Fan|Postcard Club|Teacup Parade|Lost Mitten|Kite Season|Lemon Ghost|Orange Juice Sky|Hotel Stationery|Cassette Weather|Telephone Wire|Lamp Store|Grocery Flowers|Bus Shelter|Cloud Department|Library Ghosts|Thrift Store Saints|Pocket Change Choir|Rainy Matinee|The Lost Umbrellas|Lost & Found Box|The Spare Umbrellas|Second Floor Walkup|Tuesday Leftovers|Paper Plane Society|The Polite Ghosts|Hallway Light|Corner Store Flowers|The Bike Lock|Sunday Crossword|Unread Postcards|The Kitchen Radio|Thrift Store Cardigan|Rooftop Antenna|Waiting Room Plants|The Pencil Sharpeners|Folded Maps|Laundry Day Club|The Spare Batteries|Mailbox Flag|Porch Light Society|Index Cards|Lukewarm Tea Club|The Window Cleaners|Cassette Rewind|Small Talk Society|Overdue Library Books|The Sleepy Tourists`),
    adj: list(`Borrowed|Paper|Sleepy|Quiet|Sunday|Pocket|Crooked|Small|Lost|Spare|Distant|Rented`),
    plural: list(`Lights|Keys|Umbrellas|Houseplants|Satellites|Postcards|Pigeons|Kites|Lanterns|Neighbors|Cassettes|Tourists|Bicycles`),
    suffix: list(`Weather|Season|Club|Radio|Practice|Society|Receipt|Parade|Department|Choir`),
  },
  punk: {
    names: list(`Spare Change Riot|Busted Lip Club|Basement Lease|Safety Pin Saints|Teenage Overtime|Broken Turnstile|Discount Saints|The Fire Exits|Bus Fare|Cold Pizza Riot|Unpaid Interns|Cracked Screen|Wrong Bus|Bent Spoons|Broken Lease|The Stage Divers|Spilled Soda|Rusty Stapler|Late Rent Riot|Parking Meter Violation|Busted Vending Machine|Overdraft Fee|The Unpaid Tabs|Flat Tire Riot|The Fire Alarms|Laundromat Brawl|Cancelled Lease|Rent Due Friday|The Hall Pass Forgers|Gum Under the Desk|The Late Shift Rats|Bounced Check Club|The Mop Bucket|Clearance Rack Riot|The Detention Slips|Fast Food Uniform|The Busted Lockers|Broken Turnstile Club|Final Notice Kids|The Bad Landlords|The Lost Deposits|No Loitering Sign|The Shift Managers|Dumpster Lid|Paper Jam Riot|The Bent Coat Hangers`),
    adj: list(`Cheap|Broke|Feral|Bent|Busted|Overdue|Teenage|Rotten|Sour|Angry|Unpaid|Loud`),
    plural: list(`Landlords|Dropouts|Strays|Tickets|Neighbors|Interns|Rats|Sirens|Vandals|Shoplifters|Trespassers|Hall Monitors`),
    suffix: list(`Riot|Strike|Violation|Complaint|Problem|Club|Notice|Kids|Union|Overdrive`),
  },
  metal: {
    names: list(`Iron Reliquary|Pyreward|Grave Orchard|Cinder Throne|Bone Lantern|Black Tithe|Ossuary Bloom|Wolves of the Barrow|Anvilborn|Night Sepulchre|Gallows Weather|Saltgrave|The Ninth Furnace|Charnel Moon|Crypt Lantern|Vultures at Vespers|Ember Tomb|The Drowned Bell|Throne of Wasps|Blackthorn Rite|Sulfur Hymnal|The Iron Hour|Mausoleum Sun|Funeral Weather|Obsidian Mass|Thornmother|Glacier Tomb|Scorched Psalm|Wolfspire|Ninefold Ash|The Gallows Choir|Cairnbreaker|Lead Saint|Witchfire Engine|Basalt Oath|Viper Liturgy|Shroudwalker|Grave Machinery|Black Salt Rite|Ironmoss|Plague Bell|Cinderghast|Rust Chapel|Pale Furnace|The Ash Kings|Tomb of Antlers|Wraithwake|Hammer of Embers|Ashen Reliquary|Vault of Cinders|The Hollow Anvil|Charnel Bells|Sepulchre Weather|Ironmoor|Throne of Rust|The Barrow Hymns|Cinderwolf|Pyre Sermon|Grave Lantern Choir|The Drowned Altar|Bonefire Rite|Crypt of Embers|The Ossuary Gate|Frostgrave Covenant|Wolfsbane Liturgy|Black Anvil Rite|The Ember Crypt|Shrouded Furnace|Thorn Sepulchre|Ashmoor Choir|The Iron Barrow|Hearse Weather|Coffin Lantern|Vigil of Ash|The Last Reliquary|Graveforge|Cinder Hymnal|Hollowpyre|Mournwater|The Pale Ossuary`),
    adj: list(`Iron|Ashen|Hollow|Black|Drowned|Burning|Pale|Frozen|Cursed|Ancient|Silent|Bleeding`),
    plural: list(`Kings|Wolves|Crowns|Furnaces|Graves|Thrones|Bells|Ravens|Altars|Serpents|Gallows|Wraiths|Hammers|Pyres|Tombs`),
    suffix: list(`grave|wake|forge|Pyre|Rite|Throne|Hymnal|Covenant|Tomb|Liturgy`),
  },
  jazz: {
    names: list(`The Blue Hour Union|After Midnight Quartet|Late Train Trio|Smoke Ring Sextet|Lenox Avenue Trio|The Last Call Five|Saturday Brass|Crescent Street Quartet|Half Note Social|Moonlight Standards|Amber Lamp Trio|Walking Bass Club|Ballroom Ghosts|Cigar Box Quartet|Satin Hour|Night Owl Trio|The Brushwork|Uptown Standard|Copper Mute|The Gin Rummy Five|Supper Club Quartet|Dim Lights Trio|Velvet Changes|Second Line Social|Downbeat Society|Lamp Post Quartet|Rainy Day Standards|Hotel Lobby Trio|Seventh Street Sextet|Satin Doll Society|Last Train Home Trio|Tuesday Night Quartet|Valve & Reed|Moon Over Lenox|Basement Standards|The Late Seating Trio|Cigarette Case Quartet|Uptown Matinee|The Coat Room Five|Blue Ashtray Trio|The Corner Booth Quartet|Velvet Rope Sextet|Last Streetcar|The Rainy Tuesday Trio|Hatbox Quartet|The Bar Napkins|Satin Lapel|Second Set Society|The Brass Doorknob|Smoky Mezzanine|The Coffee Ring Trio|Lamplight Standards|The Dime Store Quintet|After Close|The Whiskey Glass Five|Fedora Sessions|The Piano Bench|Midtown Brushes|The Velvet Lapels|Late Seating|The Ashtray Quintet|Saturday Mezzanine|The Booth Regulars|Swing Shift Society|The Copper Cufflinks|The Tuesday Regulars|Lantern Room Trio`),
    adj: list(`Late|Velvet|Midnight|Blue|Satin|Uptown|Smoky|Golden|Lazy|Rainy|Copper|Quiet`),
    plural: list(`Standards|Changes|Lanterns|Porters|Cufflinks|Brushes|Hours|Saxophones|Matinees|Owls|Regulars|Bandstands|Ballads`),
    suffix: list(`Trio|Quartet|Quintet|Standard|After Hours|Sessions|Society|Brass|Sextet|Hour`),
  },
  "hip-hop": {
    names: list(`Crate Diggers Union|Boom Box Society|Block Party Collective|Sample Clearance|The Loop Kings|Street Lamp Collective|Rooftop Cypher|Late Pass|Block Captains|Corner Kings|Laundromat Lyrics|Brick City Collective|Turntable Ghosts|Sneaker Box|Vinyl Ledger|Subway Sermon|Headphone Weather|Gold Chain Choir|Pager Era|Payphone Poets|Tape Deck Society|Fresh Batteries|Free Throws|Sample Library|Breakbeat Society|Back Seat Cypher|Cardboard Kings|Bodega Cat Collective|The Stoop Scribes|Fire Escape Radio|Bus Pass Poets|The Lunch Money Crew|Laundromat Cypher|Corner Phone Booth|The Crate Dust Society|The Basement Loops|Rooftop Ledger|The Bodega Kings|Penny Candy Collective|Sidewalk Cypher|The Mixtape Ledger|Stoop Sale|The Turntable Scribes|Block Letters|The Brick Stoop Crew|Bus Stop Cypher|Notebook Margins|The Corner Ledger|Subway Map Society|The Late Pass Crew|Payphone Radio|The Dusty Needles|Graph Paper Poets|The Boom Bap Ledger|Cassette Deck Kings|The Courtside Scribes|Sample Pack Society|The Vinyl Sleeves|Midnight Bodega|The Crosstown Tapes|Fresh Laces Union`),
    adj: list(`Golden|Dusty|Late|Fresh|Crosstown|Uptown|Rooftop|Corner|Night|Basement|Boom Bap|Brick`),
    plural: list(`Poets|Kings|Captains|Cyphers|Diggers|Tapes|Owls|Breaks|Loops|Saints|Scribes|Stoops`),
    suffix: list(`Collective|Cypher|Tapes|Society|Radio|Edition|Ledger|Kings|Crew|Union`),
  },
  country: {
    names: list(`Dust Bowl Choir|Prairie Fire Revival|Hollow Creek Ramblers|The Feed Store|Lonesome Pine Union|The Fence Menders|Pickup Truck Gospel|Sagebrush Social|Mesa Drifters|Two Lane Highway|Barn Dance Saints|Cattle Guard|Copper Canyon Ramblers|Front Porch Preachers|Windmill Choir|Truck Stop Angels|Lantern Hill|Rain Barrel|Tumbleweed Motel|High Plains Choir|Muddy Creek Revival|Bootleg County|Old Mill Road|Sunday Supper Band|Rattlesnake Ridge|Long Gone Ramblers|Grange Hall|The Fence Line|Barbed Wire Choir|Cast Iron Sunday|Gravel Shoulder|The Feed Lot Ramblers|Rusty Mailbox|Tailgate Sermon|Back Porch Hymnal|Dusty Spur Revival|The Grain Silo|Hay Bale Choir|Two Stall Barn|The Fence Line Drifters|Creek Water Revival|Cast Iron Skillet|The Pickup Preachers|Dirt Road Almanac|Windmill County|The Tumbleweed Choir|Barn Owl Ramblers|The Gravel Pit Saints|Truck Bed Sunday|The Hitching Post|Rattlesnake Ridge Revival|The Cotton Field Choir|Broken Fence Ramblers|County Fair Revival|The Saddle Bags|Red Clay Hymnal|Ford Ranger Sunday|The Prairie Dogs Union|Front Porch Almanac|The Horseshoe Pit`),
    adj: list(`Dusty|Lonesome|Red Dirt|Rusty|Muddy|Gravel|Prairie|Sunday|Rambling|Painted|Blackwater|High Plains`),
    plural: list(`Ramblers|Drifters|Spurs|Saints|Preachers|Cowhands|Wildflowers|Fence Menders|Mules|Riders|Lanterns|Pickups|Fiddlers|Bandits|Horseshoes`),
    suffix: list(`County|Ramblers|Creek|Revival|Ridge|Drifters|Sunday|Road|Choir|Line`),
  },
  folk: {
    names: list(`Wool Thread|Orchard Lantern|Hollow Oak Society|Wren & the Woodpile|Kindling Song|The Hedgerows|Spindle & Hearth|Juniper Hymnal|Bramble Union|Old Ferry|Acorn Almanac|Barn Owl Choir|Moss & Lantern|Stone Bridge Singers|Little Fieldmouse|Woodstove|Linen & Lark|The Brook Trout|Northwind Almanac|Lantern Fair|Morning Chores|Honeycomb Hollow|Pinecone Parade|The Wanderlings|Blackberry Bramble|Salt Marsh Singers|Firefly Almanac|Quilting Bee|Lark Ascending|Birch & Bell|Woodpile Almanac|The Kettle Singers|Mossy Gate|Bramble & Thread|The Lantern Pickers|Hearthstone Society|The Wool Spinners|Fieldstone Wall|Juniper Ferry|The Hollow Fiddles|Candlewick|The Bird Nest Choir|Apple Cellar|The Thistle Pickers|Shepherd's Lantern|Mill Wheel|The Quilt Society|Sparrow Almanac|The Woodstove Singers|Hayloft Hymnal|The Wandering Larks|Cider Press|The Pine Needle Choir|Willow Basket|The Morning Milkers|Barley Field Society|The Copper Kettles|Hedgerow Almanac|Driftwood Fiddle|The Lantern Ferry`),
    adj: list(`Willow|Woven|Mossy|Quiet|Little|Wandering|Hollow|Northern|Cedar|Morning|Wild|Gentle`),
    plural: list(`Wrens|Larks|Lamplighters|Hedgerows|Ferrymen|Weathervanes|Fiddles|Orchards|Meadows|Pickers|Lanterns|Thistles|Foxes|Kettles|Shepherds`),
    suffix: list(`Almanac|Hollow|Hymnal|Singers|Choir|Society|Union|Ferry|Meadow|Fair`),
  },
  electronic: {
    names: list(`Relay Signal|Glass Grid|Quiet Satellite|Prism Club|Circuit Choir|Pulse Motel|Afterglow Systems|Laser Botany|Sine Garden|Modem Hymns|Late Data|Glow Stick Saints|Ultraviolet Club|Satellite Gardens|Data Rain|Hologram Choir|Strobe Season|The Night Servers|Midnight Uplink|Polar Pulse|Lumen Drive|Screen Glow|Night Bus Radio|Server Farm|Quartz Hour|Night Shift Modem|The Glass Servers|Vapor Arcade|Halogen Club|The Signal Towers|Static Aquarium|The Polar Circuits|Lowpass Hotel|Dial Tone Garden|The Ultraviolet Relays|Fiber Optic Choir|Neon Laundromat|The Modular Ghosts|Pixel Fog|The Server Room|Midnight Firmware|Laser Pool|The Analog Satellites|Cooling Fan|Backlight Club|The Magnetic Arcades|Data Center Bloom|Screen Saver Society|The Static Ferry|Frequency Motel|The Glass Modems|Infrared Garden|The Signal Lanterns|The Chrome Pigeons`),
    adj: list(`Neon|Liquid|Modular|Binary|Silent|Chrome|Ultraviolet|Polar|Glass|Velvet|Analog|Magnetic`),
    plural: list(`Signals|Satellites|Circuits|Servers|Prisms|Relays|Frequencies|Pixels|Lasers|Arcades|Strobes|Modems|Orbits|Machines`),
    suffix: list(`Signal|Systems|Mode|wave|Club|Frequency|Station|Circuit|Garden|Drive`),
  },
  pop: {
    names: list(`Flash Photo|Summer Receipt|Glitter Hour|Pink Lemonade Club|Sugar Rush Social|Bubblegum Weather|Rollerskate Summer|Sunday Sundae|Strawberry Static|Mirror Selfie|Neon Peach|Prom Weather|Bright Side Club|Tangerine Radio|Lip Gloss Summer|Cotton Candy Kids|Starlight Mall|Spark Parade|Pastel Hour|Twinkle Club|Shooting Star Social|Weekend Mode|Flower Crown Club|Popsicle Summer|Bright Lights Club|Polaroid Party|Glitter Gym|Sundress Weather|Confetti Hour|Phone Case|Mall Rats Club|Pink Sky Radio|Sunny Side Club|Gold Hoops|Glitter Receipt|Lip Gloss Weather|The Disco Napkins|Sparkle Hour|The Candy Wrappers|Roller Rink Social|Pastel Weekend|The Phone Charms|Sunscreen Season|Milkshake Parade|The Hair Clips|Lemon Fizz|Pool Party Club|Peach Fuzz Parade|The Bubble Baths|Glitter Pen|Strawberry Hour|Sunday Brunch Club|The Silver Stickers|Daydream Receipt|Pink Sunglasses|Sherbet Season|Holiday Glitter|The Phone Booths`),
    adj: list(`Candy|Silver|Fizzy|Peach|Golden|Pink|Shiny|Sunny|Bubblegum|Pastel|Glitter|Cherry`),
    plural: list(`Ribbons|Balloons|Sparklers|Popsicles|Sequins|Daydreams|Mirrors|Sodas|Stickers|Starlets|Afterparties|Polaroids|Charms`),
    suffix: list(`Summer|Club|Pop|Radio|Party|Hour|Parade|Social|Weather|Season`),
  },
} satisfies Record<string, GenreWords>;

/** Mixed into any genre's batch when a vibe is picked. */
export const VIBE_NAMES: Record<string, string[]> = {
  dark: list(`Raven Hotel|Shadow Department|Night Cathedral|Cold Chapel|Haunted Motel|The Last Lamp|Nightshade Union|Candle Smoke|Hollow Bell Tower|Crows at Vespers|Raven Weather|Funeral Lilies|Night Chapel Choir|The Black Veil Society|Cold Iron Lantern|Midnight Mausoleum|Ash on the Altar|The Widow's Lantern|Shadow Parish|The Empty Pews`),
  dreamy: list(`Halo Motel|Slow Satellite|Lagoon Hour|Petal Static|Glass Swans|Sleepwalk Club|Haze Garden|Silver Lagoon|Floating Lanterns|Starlight Laundry|The Sleepy Hours|Cloud Hammock|Slow Motion Garden|Velvet Pillowcase|The Moonlit Pool|Half Asleep Club|Silver Hammock|The Soft Satellites|Dream Ferry|Pillow Talk Garden|Glass Lagoon|Sleepy Planetarium|Morning Haze Society|Petal Weather`),
  funny: list(`Pickle Diplomacy|Kazoo Emergency|Soggy Waffles|Noodle Incident|Spatula Union|The Wobbly Chairs|Crispy Pigeons|Lukewarm Coffee|Parallel Parking|Dad Joke Society|The Expired Coupons|Grandma's Wifi|Microwave Dinner|The Forgotten Passwords|The Missing Remote|Kazoo Orchestra|Expired Coupon Club|Microwave Popcorn|Lost Car Keys|The Napkin Holders|Hold Music|Leftover Lasagna|Unread Emails|Spilled Cereal`),
  gritty: list(`Rivet & Brick|Cracked Asphalt|Concrete Hymns|Burnt Coffee|Night Shift Union|Oil Rag|Loading Dock|Busted Knuckles|Shift Whistle|Rusted Rebar|The Night Welders|Oil Drum Fire|Grease Gun|Concrete Sermon|Iron Filings|The Loading Docks|Hard Hat Hymnal|Smokestack Saints|Chain Link Choir|Asphalt Gospel|The Night Haulers|Burnt Clutch`),
  retro: list(`Jukebox Weather|Drive-In Saints|Sepia Hour|Rotary Phone|Vinyl Saturday|Malt Shop|Soda Fountain|Roller Rink|Motel Neon|Hi-Fi Club|Sock Hop|Diner Lights|Ballroom Ghosts|Wood Panel Wagon|The Jukebox Coins|Drive-In Double Feature|Malt Shop Radio|Chrome Diner|The Hi-Fi Cabinet|Vinyl Booth|Tube Amp Sunday|The Roller Rink Organ|Starlight Motor Inn|Velvet Lounge Chair|Sunday Drive-In`),
};

/** Endings any word can take, on top of the genre's own. */
export const COMMON_SUFFIX = list(`Club|Union|Society|Season|Motel|Parade|Radio|Hour|Social|Department|Lights|Choir`);
/** Openings any word can take. */
export const COMMON_PREFIX = list(`Saint|Little|Young|Ghost of|Hotel`);

/** Images for "Just set the mood": words that suggest the place or thing without naming it. */
export const IMAGERY: Record<string, string[]> = {
  garage: list(`Side Door|Bare Bulb|Concrete|Oil Rag|Practice Room|Workbench|Extension Cord`),
  ocean: list(`Low Tide|Breaker|Salt Line|Undertow|Driftwood|Sea Glass|Tide Pool`),
  sea: list(`Low Tide|Breaker|Salt Line|Undertow|Driftwood|Sea Glass|Tide Pool`),
  night: list(`Last Bus|Porch Light|Night Shift|Moon|Streetlight|Small Hours|Night Owl`),
  rain: list(`Downpour|Gutter|Tin Roof|Puddle|Umbrella|Drizzle|Storm Drain`),
  fire: list(`Ember|Ash|Kindling|Smoke|Matchbook|Bonfire|Cinder`),
  river: list(`Riverbend|Ferry|Undertow|Riverstone|Mill Race|Low Water|Delta`),
  city: list(`Crosstown|Fire Escape|Subway|Rooftop|Streetlight|Bodega|Overpass`),
  summer: list(`Heatwave|Sunburn|Pool Day|Lemonade|Firefly|Sprinkler|Long Weekend`),
  winter: list(`Frost|Snow Day|Cold Snap|Woodstove|Black Ice|Sleet|Wool Coat`),
  desert: list(`Mesa|Sagebrush|Dust Devil|Mirage|Saguaro|Heat Shimmer|Dry Wash`),
  forest: list(`Pine|Fern|Hollow|Birch|Moss|Clearing|Deadfall`),
  space: list(`Low Orbit|Satellite|Comet|Moonbase|Starfield|Zero Gravity|Launchpad`),
};
