import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { bearerMatches, chicagoWindow, chicagoYesterday, countBy, isDay } from "@/lib/report-day";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

/**
 * GET /api/report-stats?day=YYYY-MM-DD, the daily report's counts for one Chicago day (default
 * yesterday). Needs `Authorization: Bearer <REPORT_KEY>`; REPORT_KEY is a Cloudflare secret, never
 * in this repo, and without it the route answers 404. Counts only: no names, emails or ids.
 * People in metrics_excluded or pulse_viewers (the owner and testers) are left out, as in pmf_pulse.
 */
export async function GET(req: Request) {
  if (!bearerMatches(req.headers.get("authorization"), process.env.REPORT_KEY)) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  }
  const asked = new URL(req.url).searchParams.get("day");
  const day = asked ?? chicagoYesterday();
  if (!isDay(day)) return NextResponse.json({ error: "Send day as YYYY-MM-DD." }, { status: 400, headers });
  const db = adminClient();
  if (!db) return NextResponse.json({ error: "unavailable" }, { status: 503, headers });

  const { start, end } = chicagoWindow(day);
  const since24h = new Date(Date.now() - 86_400_000).toISOString();
  try {
    const [excludedA, excludedB, fresh, onboarded, total, totalOnboarded, active] = await Promise.all([
      db.from("metrics_excluded").select("profile_id"),
      db.from("pulse_viewers").select("profile_id"),
      db.from("profiles").select("id, invite_source, onboarded_at").gte("created_at", start).lt("created_at", end).limit(5000),
      db.from("profiles").select("id").gte("onboarded_at", start).lt("onboarded_at", end).limit(5000),
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("profiles").select("id", { count: "exact", head: true }).not("onboarded_at", "is", null),
      db.from("profiles").select("id").gte("last_active_at", since24h).limit(5000),
    ]);
    const failed = [fresh, onboarded, total, totalOnboarded, active].find((r) => r.error);
    if (failed) throw failed.error;
    const excluded = new Set([...(excludedA.data ?? []), ...(excludedB.data ?? [])].map((r) => r.profile_id as string));
    const keep = <T extends { id: string }>(rows: T[] | null) => (rows ?? []).filter((r) => !excluded.has(r.id));
    const newPeople = keep(fresh.data as { id: string; invite_source: string | null; onboarded_at: string | null }[] | null);
    return NextResponse.json({
      app: "mixstro",
      day,
      timezone: "America/Chicago",
      new_profiles: newPeople.length,
      new_profiles_by_source: countBy(newPeople.map((p) => p.invite_source)),
      new_profiles_onboarded: newPeople.filter((p) => p.onboarded_at).length,
      onboarded: keep(onboarded.data as { id: string }[] | null).length,
      active_last_24h: keep(active.data as { id: string }[] | null).length,
      total_profiles: Math.max(0, (total.count ?? 0) - excluded.size),
      total_onboarded: totalOnboarded.count ?? 0,
    }, { headers });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers });
  }
}
