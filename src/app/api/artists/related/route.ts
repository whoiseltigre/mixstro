import { NextResponse } from "next/server";
import { similarArtists } from "@/lib/similar-artists";
import { callerIp, withinBudget } from "@/lib/request-guard";

/** GET /api/artists/related?name=Khruangbin → { artists: [{ id, name, image? }] }, artists similar to that one
 * (Deezer and ListenBrainz blended, see src/lib/similar-artists.ts). Hourly budgets per address and overall. */
export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name")?.slice(0, 100) ?? "";
  if (name.trim() && !(await withinBudget([{ key: `artists-related:ip:${await callerIp()}`, limit: 300, windowSeconds: 3600 }, { key: "artists-related:all", limit: 10000, windowSeconds: 3600 }]))) {
    return NextResponse.json({ artists: [] }, { status: 429 });
  }
  try {
    const artists = (await similarArtists(name)).map(({ id, name, image }) => ({ id, name, image }));
    return NextResponse.json({ artists }, { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=604800" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ artists: [] }, { status: 502 });
  }
}
