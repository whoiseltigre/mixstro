import { NextResponse } from "next/server";
import { callerIp, withinBudget } from "@/lib/request-guard";

export type Place = { label: string; detail: string; lat: number; lng: number };

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: { name?: string; city?: string; state?: string; country?: string; countrycode?: string; type?: string };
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

  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mixstro (https://app.mixstro.com)" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return NextResponse.json({ places: [], upstream: res.status }, { status: 502 });
    const { features = [] } = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const places: Place[] = [];
    for (const f of features) {
      const place = toPlace(f);
      if (!place || seen.has(place.label)) continue;
      seen.add(place.label);
      places.push(place);
      if (places.length === 5) break;
    }
    return NextResponse.json({ places }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (e) {
    return NextResponse.json({ places: [], upstream: (e as Error)?.name ?? "error" }, { status: 502 });
  }
}

/** "Echo Park, Los Angeles" for a neighborhood, "Austin, TX" for a US city, "Arendonk, Belgium" elsewhere. */
function toPlace(f: PhotonFeature): Place | null {
  const p = f.properties ?? {};
  const [lng, lat] = f.geometry?.coordinates ?? [];
  if (!p.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const us = p.countrycode === "US";
  const state = us && p.state ? (US_STATES[p.state] ?? p.state) : p.state;
  const inCity = p.city && p.city !== p.name ? p.city : undefined;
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
