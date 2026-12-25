import { NextResponse } from "next/server";
import { callerIp, withinBudget } from "@/lib/request-guard";

export type Place = { label: string; detail: string; lat: number; lng: number };

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: { name?: string; city?: string; county?: string; state?: string; country?: string; countrycode?: string; type?: string };
};

/**
 * GET /api/places?q=echo → { places: [{ label: "Echo Park, Los Angeles", detail: "California, United States", lat, lng }] }
 *
 * Suggestions while someone types where they're based, so "la" becomes a real place they pick
 * instead of a guess. Photon (OpenStreetMap data, made for search-as-you-type) answers, leaning
 * towards places near the visitor when Cloudflare knows roughly where they are.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return NextResponse.json({ places: [] });
  if (!(await withinBudget([{ key: `places:ip:${await callerIp()}`, limit: 600, windowSeconds: 3600 }, { key: "places:all", limit: 20000, windowSeconds: 3600 }]))) {
    return NextResponse.json({ places: [], error: "Too many searches. Try again in a bit." }, { status: 429 });
  }

  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  for (const layer of ["city", "district", "locality"]) url.searchParams.append("layer", layer);
  const near = await visitorPoint();
  if (near) {
    url.searchParams.set("lat", near.lat.toFixed(2));
    url.searchParams.set("lon", near.lng.toFixed(2));
  }

  let photon = await fromPhoton(url);
  if (!photon.places && near) {
    // Photon sometimes fails only when asked to lean towards a point: ask once more without it.
    url.searchParams.delete("lat");
    url.searchParams.delete("lon");
    photon = await fromPhoton(url);
  }
  let found = photon.places?.length ? photon.places : ((await fromOpenMeteo(q)).places ?? []);
  // "East Austin", "Downtown Nashville": a part of town the town search doesn't know. Find the
  // town and keep the words they typed, so it never comes back empty.
  if (!found.length) found = await partOfTown(q);
  // The town search lists the biggest place first, wherever it is. Lift the ones close to the
  // visitor (about 100 miles) to the top and leave the rest in that order, since a phone's rough
  // location is often wrong and "Austin" must still offer Texas.
  if (near && !photon.places?.length) {
    const close = (p: Place) => gap(p, near) < 1.5;
    found = [...found.filter(close).sort((a, b) => gap(a, near) - gap(b, near)), ...found.filter((p) => !close(p))];
  }
  const seen = new Set<string>();
  const places = found.filter((p) => !seen.has(p.label) && seen.add(p.label)).slice(0, 5);
  if (!places.length && !photon.places) return NextResponse.json({ places, upstream: photon.why }, { status: 502 });
  return NextResponse.json({ places }, { headers: { "Cache-Control": "private, max-age=3600" } });
}

/** Photon: towns and neighborhoods, nearest first. `places` is undefined when it couldn't answer. */
async function fromPhoton(url: URL): Promise<{ places?: Place[]; why?: string }> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mixstro (https://app.mixstro.com)" }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { why: `photon ${res.status}` };
    const { features = [] } = (await res.json()) as { features?: PhotonFeature[] };
    return { places: features.map(toPlace).filter((p): p is Place => p !== null) };
  } catch (e) {
    return { why: `photon ${(e as Error)?.name ?? "error"}` };
  }
}

/** Open-Meteo's place search (GeoNames towns, biggest first), for when Photon is down or busy. */
async function fromOpenMeteo(q: string): Promise<{ places?: Place[] }> {
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return {};
    const { results = [] } = (await res.json()) as {
      results?: { name?: string; latitude?: number; longitude?: number; admin1?: string; admin2?: string; admin3?: string; admin4?: string; feature_code?: string; country?: string; country_code?: string }[];
    };
    return {
      places: results
        // Places people live (towns, neighborhoods), not the park of the same name.
        .filter((r) => !r.feature_code || /^(PPL|ADM)/.test(r.feature_code))
        .map((r) =>
          toPlace({
            geometry: { coordinates: [r.longitude ?? NaN, r.latitude ?? NaN] },
            // A neighborhood carries its city in admin3/admin4 ("Wicker Park" → Chicago).
            properties: { name: r.name, city: r.admin4 ?? r.admin3, county: r.admin2 ? `${r.admin2} County` : undefined, state: r.admin1, country: r.country, countrycode: r.country_code },
          }),
        )
        .filter((p): p is Place => p !== null),
    };
  } catch {
    return {};
  }
}

const PART = /^(north|south|east|west|northeast|northwest|southeast|southwest|downtown|central|midtown|uptown|old|upper|lower|greater)\s+(.{2,})$/i;

/** "east austin" → Austin's point, labelled "East Austin, TX". Empty when the rest isn't a town. */
async function partOfTown(q: string): Promise<Place[]> {
  const m = q.match(PART);
  if (!m) return [];
  const towns = (await fromOpenMeteo(m[2])).places ?? [];
  const part = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  return towns.slice(0, 3).map((t) => ({ ...t, label: `${part} ${t.label}` }));
}

/** Rough distance between two points, good enough to order suggestions. */
const gap = (p: Place, from: { lat: number; lng: number }) => Math.hypot(p.lat - from.lat, (p.lng - from.lng) * Math.cos((from.lat * Math.PI) / 180));

/** "Echo Park, Los Angeles" for a neighborhood, "Austin, TX" for a US city, "Arendonk, Belgium" elsewhere. */
function toPlace(f: PhotonFeature): Place | null {
  const p = f.properties ?? {};
  const [lng, lat] = f.geometry?.coordinates ?? [];
  if (!p.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const us = p.countrycode === "US";
  const state = us && p.state ? (US_STATES[p.state] ?? p.state) : p.state;
  // OpenStreetMap files Chicago's neighborhoods under its old townships ("West Chicago Township"),
  // so Wicker Park came out as "Wicker Park, IL". Chicago's townships all sit in Cook County; any
  // other township is dropped for the state.
  const city = us && p.city?.endsWith(" Township") ? (p.county === "Cook County" ? "Chicago" : undefined) : p.city;
  // "Austin, City of Austin" says the same place twice: the state says more.
  const inCity = city && city !== p.name && !city.endsWith(` of ${p.name}`) ? city : undefined;
  const label = [p.name, inCity ?? (us ? state : p.country)].filter(Boolean).join(", ");
  const detail = [p.state, us ? "United States" : p.country].filter((x) => x && !label.includes(x)).join(", ");
  return { label, detail, lat: Math.round(lat! * 100) / 100, lng: Math.round(lng! * 100) / 100 };
}

/** Roughly where the visitor is (city level), from Cloudflare's edge. Undefined off Cloudflare. */
async function visitorPoint(): Promise<{ lat: number; lng: number } | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const cf = (await getCloudflareContext({ async: true })).cf as { latitude?: string; longitude?: string } | undefined;
    const lat = Number(cf?.latitude);
    const lng = Number(cf?.longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? { lat, lng } : undefined;
  } catch {
    return undefined;
  }
}

const US_STATES: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE",
  "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN",
  Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
  "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR",
  Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT",
  Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY", "Puerto Rico": "PR",
};
