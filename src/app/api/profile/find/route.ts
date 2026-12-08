import { NextResponse } from "next/server";
import { findProfile } from "@/lib/profile-finder";
import { callerIp, memoLookup, withinBudget } from "@/lib/request-guard";

const lookups = memoLookup<Awaited<ReturnType<typeof findProfile>>>(6 * 3600_000, 10 * 60_000, 200);

/**
 * GET /api/profile/find?q=<a link or a name> → { profile: { name, photo?, genre?, sources, songs } | null }
 * "Build my profile" (see lib/profile-finder.ts). Each lookup can fan out to several services, so
 * the budgets are tighter than the plain music search.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 300).trim() ?? "";
  if (q.length < 2) return NextResponse.json({ profile: null });
  if (!(await withinBudget([{ key: `profile:find:ip:${await callerIp()}`, limit: 40, windowSeconds: 3600 }, { key: "profile:find:all", limit: 2000, windowSeconds: 3600 }]))) {
    return NextResponse.json({ profile: null, error: "busy" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const profile = await lookups(q.toLowerCase(), () => findProfile(q), (p) => !p).catch(() => null);
  return NextResponse.json({ profile: profile ?? null }, { headers: { "Cache-Control": "no-store" } });
}
