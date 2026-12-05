import { NextResponse } from "next/server";
import { activeProvider, searchArtistsRemote } from "@/lib/artist-search";
import { callerIp, withinBudget } from "@/lib/request-guard";

/** GET /api/artists?q=khruangbin → { provider, artists: [{ id, name, image? }] }
 * Anonymous, so each address and the whole site have an hourly budget before the provider is called. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 100) ?? "";
  if (q.trim().length >= 2 && !(await withinBudget([{ key: `artists:ip:${await callerIp()}`, limit: 600, windowSeconds: 3600 }, { key: "artists:all", limit: 20000, windowSeconds: 3600 }]))) {
    return NextResponse.json({ provider: activeProvider(), artists: [], error: "Too many searches. Try again in a bit." }, { status: 429 });
  }
  try {
    const artists = await searchArtistsRemote(q);
    return NextResponse.json(
      { provider: activeProvider(), artists },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Artist search is unavailable right now." }, { status: 502 });
  }
}
