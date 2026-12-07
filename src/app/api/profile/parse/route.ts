import { NextResponse } from "next/server";
import { parseTalk, talkConfigured } from "@/lib/profile-talk";
import { callerIp, readJson, withinBudget } from "@/lib/request-guard";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/profile/parse { text } → { heard: { name?, instruments, bands, influences } | null }
 * "Talk your profile" (lib/profile-talk.ts). Signed-in musicians only, with tight budgets because
 * every call is a paid model request.
 */
export async function POST(req: Request) {
  if (!talkConfigured()) return NextResponse.json({ heard: null, error: "off" }, { status: 503 });
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) return NextResponse.json({ heard: null, error: "signin" }, { status: 401 });
  const body = (await readJson(req, 12_000)) as { text?: unknown } | null | undefined;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 4000) : "";
  if (text.length < 8) return NextResponse.json({ heard: null });
  const ok = await withinBudget(
    [
      { key: `profile:parse:user:${user.id}`, limit: 12, windowSeconds: 3600 },
      { key: `profile:parse:ip:${await callerIp()}`, limit: 20, windowSeconds: 3600 },
      { key: "profile:parse:all", limit: 400, windowSeconds: 3600 },
    ],
    { failClosed: true },
  );
  if (!ok) return NextResponse.json({ heard: null, error: "busy" }, { status: 429, headers: { "Retry-After": "60" } });
  const heard = await parseTalk(text).catch(() => null);
  return NextResponse.json({ heard }, { headers: { "Cache-Control": "no-store" } });
}
