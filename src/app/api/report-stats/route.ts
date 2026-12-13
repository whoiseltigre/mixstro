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
  // PostgREST returns at most 1000 rows a call, so every list is read a page at a time.
  type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;
  const all = async <T,>(page: (from: number, to: number) => Page<T>) => {
    const rows: T[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await page(from, from + 999);
      if (error) throw error;
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) return rows;
    }
  };
  try {
    type Fresh = { id: string; invite_source: string | null; onboarded_at: string | null };
    const [excludedA, excludedB, fresh, onboarded, total, totalOnboarded, active] = await Promise.all([
      all<{ profile_id: string }>((f, t) => db.from("metrics_excluded").select("profile_id").range(f, t)),
      all<{ profile_id: string }>((f, t) => db.from("pulse_viewers").select("profile_id").range(f, t)),
      all<Fresh>((f, t) => db.from("profiles").select("id, invite_source, onboarded_at").gte("created_at", start).lt("created_at", end).order("id").range(f, t)),
      all<{ id: string }>((f, t) => db.from("profiles").select("id").gte("onboarded_at", start).lt("onboarded_at", end).order("id").range(f, t)),
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("profiles").select("id", { count: "exact", head: true }).not("onboarded_at", "is", null),
      all<{ id: string }>((f, t) => db.from("profiles").select("id").gte("last_active_at", since24h).order("id").range(f, t)),
    ]);
    if (total.error) throw total.error;
    if (totalOnboarded.error) throw totalOnboarded.error;
    const excluded = new Set([...excludedA, ...excludedB].map((r) => r.profile_id));
    const ids = [...excluded];
    // How many excluded people are in each total, so both totals drop exactly those profiles.
    const [excludedTotal, excludedOnboarded] = ids.length
      ? await Promise.all([
          db.from("profiles").select("id", { count: "exact", head: true }).in("id", ids),
          db.from("profiles").select("id", { count: "exact", head: true }).in("id", ids).not("onboarded_at", "is", null),
        ])
      : [{ count: 0, error: null }, { count: 0, error: null }];
    if (excludedTotal.error) throw excludedTotal.error;
    if (excludedOnboarded.error) throw excludedOnboarded.error;
    const keep = <T extends { id: string }>(rows: T[]) => rows.filter((r) => !excluded.has(r.id));
    const newPeople = keep(fresh);
    return NextResponse.json({
      app: "mixstro",
      day,
      timezone: "America/Chicago",
      new_profiles: newPeople.length,
      new_profiles_by_source: countBy(newPeople.map((p) => p.invite_source)),
      new_profiles_onboarded: newPeople.filter((p) => p.onboarded_at).length,
      onboarded: keep(onboarded).length,
      active_last_24h: keep(active).length,
      total_profiles: Math.max(0, (total.count ?? 0) - (excludedTotal.count ?? 0)),
      total_onboarded: Math.max(0, (totalOnboarded.count ?? 0) - (excludedOnboarded.count ?? 0)),
    }, { headers });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers });
  }
}
