import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { adminClient } from "@/lib/notify";
import { callerIp, readJson, withinBudget } from "@/lib/request-guard";

export const dynamic = "force-dynamic";

/** A sign-in body is two short strings; anything bigger isn't a sign-in. */
const MAX_BODY = 1024;

/**
 * App Review sign-in. Apple's reviewers can't read a code from our inbox, so one fixed account
 * gets a fixed code instead. Off unless both env vars are set (server-only):
 *   REVIEW_LOGIN_EMAIL  e.g. appreview@mixstro.com (an account made for review, nobody real)
 *   REVIEW_LOGIN_CODE   6+ digits, given to Apple in the review notes
 * Optional: REVIEW_LOGIN_UNTIL  ISO date/time after which it switches itself off.
 * POST { email, code } -> { token_hash } that the browser trades for a session (verifyOtp).
 * Every other email or code gets the same 404, so this can't be used to probe accounts.
 *
 * Guessing is capped: only requests naming the review email spend budget (so normal users
 * mistyping their own code never touch it), 10 tries per address per 15 minutes and 200 an
 * hour overall, checked before the code is compared. If the limiter can't be reached, no tries.
 * Turn it off after review by removing REVIEW_LOGIN_CODE.
 */
export async function POST(request: Request) {
  const want = process.env.REVIEW_LOGIN_EMAIL?.trim().toLowerCase();
  const code = process.env.REVIEW_LOGIN_CODE?.trim();
  const until = process.env.REVIEW_LOGIN_UNTIL?.trim();
  const nope = () => NextResponse.json({ error: "not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!want || !code || code.length < 6) return nope();
  if (until) {
    const end = Date.parse(until);
    if (!Number.isFinite(end) || Date.now() > end) return nope();
  }

  const raw = await readJson(request, MAX_BODY);
  if (!raw || typeof raw !== "object") return nope();
  const body = raw as { email?: unknown; code?: unknown };
  if (typeof body.email !== "string" || typeof body.code !== "string" || body.email.length > 254 || body.code.length > 64) return nope();
  const email = body.email.trim().toLowerCase();
  if (email !== want) return nope();

  const ip = await callerIp();
  const allowed = await withinBudget(
    [
      { key: `review-login:ip:${ip}`, limit: 10, windowSeconds: 900 },
      { key: "review-login:all", limit: 200, windowSeconds: 3600 },
    ],
    { failClosed: true },
  );
  // Same 404 as a wrong code, so the answer never says which email is the review one.
  if (!allowed) return nope();

  const given = Buffer.from(body.code.trim());
  const expected = Buffer.from(code);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return nope();

  const db = adminClient();
  if (!db) return nope();
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: want });
  if (error || !data.properties?.hashed_token) {
    console.error("review login:", error?.message);
    return nope();
  }
  return NextResponse.json({ token_hash: data.properties.hashed_token }, { headers: { "Cache-Control": "no-store" } });
}
