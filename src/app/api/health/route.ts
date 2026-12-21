import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { demoAllowed, isSupabaseConfigured } from "@/lib/supabase/config";
import { fcmReady } from "@/lib/fcm";

export const dynamic = "force-dynamic";

/**
 * GET /api/health → which build is live and whether it's wired up.
 * `sha` is the commit the host built, so anyone can check that production runs the reviewed
 * revision. Production answers 503 when its database settings or server key are missing, or the
 * database can't be read with them (one tiny query, 3-second limit), so a release check or
 * uptime monitor catches a bad deploy instead of a site that only looks alive.
 * `push` is true when Google accepts the Firebase key, so iPhone and Android notifications can go
 * out, or a short reason they can't (never the key itself). It doesn't change `ok`: the site works without it, but a release check should see it.
 * Previews that are meant to run as the demo set MIXSTRO_ALLOW_DEMO=1.
 */
export async function GET() {
  const strict = !demoAllowed;
  const checks = {
    database: isSupabaseConfigured,
    serverKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    reachable: false,
    push: false as true | string | false,
  };
  const db = adminClient();
  if (db) {
    try {
      const { error } = await db.from("profiles").select("id").limit(1).abortSignal(AbortSignal.timeout(3000));
      checks.reachable = !error;
    } catch {
      checks.reachable = false;
    }
  }
  checks.push = await fcmReady();
  const ok = !strict || (checks.database && checks.serverKey && checks.reachable);
  return NextResponse.json(
    { ok, sha: process.env.NEXT_PUBLIC_BUILD_SHA || "unknown", builtAt: process.env.NEXT_PUBLIC_BUILT_AT || null, demo: !isSupabaseConfigured, checks },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
