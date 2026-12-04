import { NextResponse } from "next/server";

/**
 * What broke on someone's phone: the "Oops" screen (src/app/error.tsx), pages that fell back to a
 * full reload (src/components/native-shell.tsx) and failed loads in the iPhone app
 * (MixstroNativePlugin.swift) report here. Each one goes to the Worker's logs (search
 * "client-error") and, a few an hour, to Resend's test inbox (delivered@resend.dev), where the
 * sent-email list shows them without anyone getting mail. No personal data beyond the page path
 * and the user agent.
 */
let sent = { hour: 0, count: 0 };

export async function POST(req: Request) {
  const raw = await req.text().catch(() => "");
  if (raw.length > 8000) return new NextResponse(null, { status: 413 });
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const text = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : typeof v === "number" || typeof v === "boolean" ? String(v) : undefined);
  const report = {
    message: text(body.message, 500),
    name: text(body.name, 80),
    digest: text(body.digest, 80),
    code: text(body.code, 40),
    url: text(body.url, 300),
    stack: text(body.stack, 3000),
    path: text(body.path, 200),
    retried: text(body.retried, 8),
    source: text(body.source, 40),
    ua: req.headers.get("user-agent")?.slice(0, 200),
    at: new Date().toISOString(),
  };
  console.error("client-error", JSON.stringify(report));
  await mailReport(report).catch(() => {});
  return new NextResponse(null, { status: 204 });
}

async function mailReport(report: Record<string, string | undefined>) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const hour = Math.floor(Date.now() / 3_600_000);
  if (sent.hour !== hour) sent = { hour, count: 0 };
  if (++sent.count > 30) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Mixstro <no-reply@mail.mixstro.com>",
      to: ["delivered@resend.dev"],
      subject: `client-error: ${report.source ?? "app"} ${report.name ?? ""} ${report.path ?? ""}`.slice(0, 150),
      text: JSON.stringify(report, null, 2),
    }),
    signal: AbortSignal.timeout(4000),
  });
}
