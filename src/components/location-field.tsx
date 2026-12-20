"use client";

import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/ui";
import { STEP_GLOW, type Draft } from "@/lib/onboarding";

const GLOW = STEP_GLOW.where;

type Place = { label: string; detail: string; lat: number; lng: number };

/**
 * "Use my location", or type and pick a real place from the suggestions (like Airbnb's "Where?").
 * Picking one keeps its point, so distances are right even for short names like "LA". Others only
 * see the neighborhood and how far away you are.
 */
export function LocationField({ draft, update }: { draft: Draft; update: (patch: Partial<Draft>) => void }) {
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string>();
  const [typed, setTyped] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const asked = useRef(0);

  // Suggestions for what's being typed, a moment after the typing stops. Only the newest answer counts.
  useEffect(() => {
    const q = draft.neighborhood.trim();
    if (!typed || q.length < 2) {
      asked.current++; // an answer still on its way for longer text shouldn't bring the list back
      return setPlaces([]);
    }
    const n = ++asked.current;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`);
        const { places = [] } = (await res.json()) as { places?: Place[] };
        if (n === asked.current) setPlaces(places);
      } catch {
        if (n === asked.current) setPlaces([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [draft.neighborhood, typed]);

  function pick(p: Place) {
    asked.current++;
    setTyped(false);
    setPlaces([]);
    update({ neighborhood: p.label, point: { lat: p.lat, lng: p.lng } });
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) return setNote("Location isn't available here. Type your neighborhood instead.");
    setLocating(true);
    setNote(undefined);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const place = await neighborhoodAt(coords.latitude, coords.longitude);
        setLocating(false);
        if (place) update({ neighborhood: place, point: { lat: Math.round(coords.latitude * 100) / 100, lng: Math.round(coords.longitude * 100) / 100 } });
        else setNote("We couldn't name that spot. Type your neighborhood instead.");
      },
      () => {
        setLocating(false);
        setNote("No problem. Type your neighborhood instead.");
      },
      { maximumAge: 600_000, timeout: 10_000 },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Field
        id="hood"
        label="Where you're based"
        placeholder="Echo Park, Los Angeles"
        autoComplete="off"
        value={draft.neighborhood}
        onChange={(e) => {
          setTyped(true);
          update({ neighborhood: e.target.value, point: undefined });
        }}
        hint={places.length ? undefined : (note ?? "Others only see your neighborhood and how many miles away you are.")}
      />
      {places.length > 0 && (
        <ul aria-label="Places" className="-mt-1 glass !bg-[rgb(26_24_22/0.92)] rounded-2xl p-1.5 flex flex-col">
          {places.map((p) => (
            <li key={p.label}>
              <button type="button" onClick={() => pick(p)} className="w-full min-h-11 flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-paper/5 text-left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-smoke" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-callout truncate">{p.label}</span>
                  {p.detail && <span className="text-caption text-smoke truncate">{p.detail}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={useMyLocation}
        disabled={locating}
        className="press self-start h-11 px-4 rounded-full font-semibold text-subhead border-[1.5px] inline-flex items-center gap-2 disabled:opacity-60"
        style={{ borderColor: GLOW, background: `color-mix(in srgb, ${GLOW} 18%, var(--color-stage))` }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
        {locating ? "Finding you…" : "Use my location"}
      </button>
    </div>
  );
}

/** Turns a point into "Neighborhood, City" with BigDataCloud's free client-side lookup. Only the name is kept, never the point. */
async function neighborhoodAt(lat: number, lng: number) {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&localityLanguage=en`,
    );
    if (!res.ok) return undefined;
    const d: { locality?: string; city?: string; principalSubdivision?: string } = await res.json();
    const parts = [d.locality, d.city && d.city !== d.locality ? d.city : d.principalSubdivision].filter(Boolean);
    return parts.length ? parts.join(", ") : undefined;
  } catch {
    return undefined;
  }
}
