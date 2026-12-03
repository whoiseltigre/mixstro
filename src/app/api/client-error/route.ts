import { NextResponse } from "next/server";

/**
 * The "Oops" screen (src/app/error.tsx) reports what broke here, so a crash on someone's phone
 * shows up in the Worker's logs (Cloudflare > Workers > mixstro > Logs, search "client-error").
 * Log only: no database, no personal data beyond the page path and the app's user agent.
 */
export async function POST(req: Request) {
  const raw = await req.text().catch(() => "");
  if (raw.length > 8000) return new NextResponse(null, { status: 413 });
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const text = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
  console.error(
    "client-error",
    JSON.stringify({
      message: text(body.message, 500),
      name: text(body.name, 80),
      digest: text(body.digest, 80),
      stack: text(body.stack, 3000),
      path: text(body.path, 200),
      ua: req.headers.get("user-agent")?.slice(0, 200),
    }),
  );
  return new NextResponse(null, { status: 204 });
}
