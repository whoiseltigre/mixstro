import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { BOT_UA, SOURCE_COOKIE, SOURCE_COOKIE_DAYS, androidStoreLink, cleanCode, iosStoreLink } from "@/lib/tracking-link";

export const dynamic = "force-dynamic";

/**
 * GET /go/<code>: a tracking link for an ad, video, creator or post.
 * Counts the tap, remembers the code for 30 days (signup saves it on the new account), then
 * opens the sign-up page. With ?to=app, phones go to their app store instead, tagged with the
 * code so App Store Connect and Play Console can count installs per link.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = cleanCode(decodeURIComponent((await params).code));
  const url = new URL(req.url);
  const ua = req.headers.get("user-agent") ?? "";
  const toApp = url.searchParams.get("to") === "app";

  let location = "/";
  if (code && toApp && /iPhone|iPad|iPod/.test(ua)) location = iosStoreLink(code);
  else if (code && toApp && /Android/.test(ua)) location = androidStoreLink(code);

  const res = new NextResponse(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  if (!code) return res;

  res.cookies.set(SOURCE_COOKIE, code, { maxAge: 60 * 60 * 24 * SOURCE_COOKIE_DAYS, path: "/", sameSite: "lax" });
  const db = BOT_UA.test(ua) ? null : adminClient();
  if (db) {
    // Counting never holds up the page for long.
    await Promise.race([db.rpc("link_click", { p_code: code }), new Promise((r) => setTimeout(r, 800))]).catch(() => {});
  }
  return res;
}
