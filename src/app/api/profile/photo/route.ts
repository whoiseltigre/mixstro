import { NextResponse } from "next/server";
import { PHOTO_HOSTS } from "@/lib/profile-finder";
import { callerIp, withinBudget } from "@/lib/request-guard";

const MAX_BYTES = 6 * 1024 * 1024;

/**
 * GET /api/profile/photo?url=<a photo "Build my profile" found> → the image itself.
 * The browser can't read most of these hosts' images directly (no CORS), and a profile photo
 * must be our own copy, not a link that can change or vanish. So we pass it through once, from
 * the music services' image hosts only, and the app uploads it like a photo you picked.
 */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (u.protocol !== "https:" || !PHOTO_HOSTS.some((h) => h.test(`.${u.hostname}`))) return new NextResponse(null, { status: 400 });
  if (!(await withinBudget([{ key: `profile:photo:ip:${await callerIp()}`, limit: 30, windowSeconds: 3600 }]))) return new NextResponse(null, { status: 429 });
  try {
    const res = await fetch(u, { signal: AbortSignal.timeout(8000), redirect: "error" });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) return new NextResponse(null, { status: 502 });
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return new NextResponse(null, { status: 413 });
    return new NextResponse(body, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
