import { NextResponse, type NextRequest } from "next/server";
import { RETURN_COOKIE, isReturnPath } from "@/lib/return-path";
import { publicOrigin } from "@/lib/redirect";

/**
 * Signed out on a band page and tapped "I'm a drummer" or "Message the band": sign up first,
 * then come straight back to this band (instead of landing on Home with the band forgotten).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const back = `/b/${(await params).id}`;
  const res = NextResponse.redirect(new URL("/", publicOrigin(request.headers, request.nextUrl.origin)));
  if (isReturnPath(back)) res.cookies.set(RETURN_COOKIE, back, { path: "/", maxAge: 3600, sameSite: "lax" });
  return res;
}
