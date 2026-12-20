import { adminClient } from "./supabase/admin";
import { nounFor } from "./instruments";
import { wants, type Prefs } from "./notification-types";
import { sendPush } from "./push";

/**
 * Sends notifications: email through Resend (mail.mixstro.com) and web push (src/lib/push.ts).
 *
 * Needs two server-only env vars: RESEND_API_KEY, and SUPABASE_SERVICE_ROLE_KEY to look
 * up the recipient's email address and settings (people can't read each other's emails).
 * Without them this quietly does nothing, so local dev and demo mode keep working.
 *
 * Push needs no extra setup (its keys live in Supabase); email needs the Resend key.
 *
 * Every send checks the recipient's notification settings and a per-type throttle per channel,
 * and never throws: a failed email must never fail the action that triggered it.
 */

const APP_URL = (process.env.APP_URL || "https://app.mixstro.com").replace(/\/$/, "");
const FROM = process.env.NOTIFY_FROM || "Mixstro <no-reply@mail.mixstro.com>";

export type NotifyType = "connect" | "message" | "jam" | "board" | "alerts" | "digest";

/** The pieces an email is built from, top to bottom inside the card (see the "Mixstro emails" design). */
export type Block =
  /** Who it's from: photo (or initial), name, and what they play and where. */
  | { kind: "who"; photo: string | null; name: string; line: string }
  | { kind: "badge"; text: string }
  | { kind: "headline"; text: string }
  | { kind: "text"; text: string }
  | { kind: "fine"; text: string }
  /** Shared influences. */
  | { kind: "chips"; items: string[] }
  /** Their message, as a chat bubble. */
  | { kind: "bubble"; text: string }
  | { kind: "voice"; seconds: number | null }
  | { kind: "jam"; startsAt: string; place: string; note?: string | null }
  /** A Board post, as a small outlined card. */
  | { kind: "post"; label: string; title: string; line: string }
  | { kind: "band"; name: string; line: string };

export type Email = {
  /** Which setting governs it (Settings > Notifications). */
  type: NotifyType;
  /** Throttle key, e.g. a connection id, so one chat sends at most one email per window. */
  ref?: string;
  /** Skip if we already sent this type+ref within this many minutes. */
  throttleMinutes?: number;
  /** A different window for the phone notification (0 = every time). Defaults to throttleMinutes. */
  pushThrottleMinutes?: number;
  /** Send the phone notification only, e.g. when they're mid-conversation and an email would be noise. */
  pushOnly?: boolean;
  subject: string;
  /** The grey line inboxes show after the subject. */
  preheader: string;
  blocks: Block[];
  /** One main button, and optionally a quiet text link for the other answer. */
  cta: { label: string; path: string };
  alt?: { label: string; path: string };
  attachments?: { filename: string; content: string; content_type?: string }[];
  /** The phone notification. Defaults to the subject and preheader, opening the main button's page. */
  push?: { title?: string; body?: string };
};

export { adminClient };

/** Anything to send with: the service role key is the only must (push keys come from Supabase). */
export const emailEnabled = () => Boolean(adminClient());

/**
 * What happened to one notification: at least one channel went out ("delivered"), nothing was
 * due (preferences, throttle, no device or address: "suppressed"), or a lookup or the email
 * provider failed in a way worth trying again ("retry"). Push is best effort and never retried.
 */
export type NotifyOutcome = "delivered" | "suppressed" | "retry";

export async function notify(recipientId: string, email: Email): Promise<NotifyOutcome> {
  try {
    const db = adminClient();
    if (!db) return "suppressed";
    const key = process.env.RESEND_API_KEY;
    const { data: prefsRow, error: prefsError } = await db.from("notification_prefs").select("prefs").eq("profile_id", recipientId).maybeSingle();
    if (prefsError) throw new Error(`prefs lookup: ${prefsError.message}`);
    const prefs = ((prefsRow?.prefs as Prefs) ?? {}) as Prefs;
    const ref = email.ref ?? "";

    const recentlySent = async (channel: "email" | "push") => {
      const minutes = channel === "push" ? (email.pushThrottleMinutes ?? email.throttleMinutes) : email.throttleMinutes;
      if (!minutes) return false;
      const since = new Date(Date.now() - minutes * 60_000).toISOString();
      const { count, error } = await db
        .from("notification_log")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", recipientId)
        .eq("type", email.type)
        .eq("ref", ref)
        .eq("channel", channel)
        .gte("sent_at", since);
      if (error) throw new Error(`throttle lookup: ${error.message}`);
      return Boolean(count);
    };
    const log = (channel: "email" | "push") => db.from("notification_log").insert({ recipient_id: recipientId, type: email.type, ref, channel });

    const sendPushSide = async (): Promise<NotifyOutcome> => {
      if (!wants(prefs, email.type, "push") || (await recentlySent("push"))) return "suppressed";
      const who = email.blocks.find((b) => b.kind === "who");
      const ok = await sendPush(db, recipientId, {
        title: email.push?.title ?? email.subject,
        body: email.push?.body ?? email.preheader,
        url: email.cta.path,
        tag: `${email.type}:${ref}`,
        icon: who?.kind === "who" ? who.photo : null,
      });
      if (!ok) return "suppressed";
      await log("push");
      return "delivered";
    };

    const sendEmailSide = async (): Promise<NotifyOutcome> => {
      if (!key || email.pushOnly || !wants(prefs, email.type, "email") || (await recentlySent("email"))) return "suppressed";
      const { data: user, error: userError } = await db.auth.admin.getUserById(recipientId);
      if (userError && userError.status !== 404) throw new Error(`user lookup: ${userError.message}`);
      const to = user?.user?.email;
      if (!to) return "suppressed";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: FROM,
          to,
          subject: email.subject,
          html: render(email),
          text: plain(email),
          ...(email.attachments ? { attachments: email.attachments } : {}),
          headers: { "List-Unsubscribe": `<${APP_URL}/settings/notifications>` },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        await log("email");
        return "delivered";
      }
      // Rate limits and provider errors are worth another try; other 4xx (bad address) are not.
      console.error("notify: Resend", res.status, (await res.text().catch(() => "")).slice(0, 200));
      return res.status === 429 || res.status >= 500 ? "retry" : "suppressed";
    };

    const sides = await Promise.all([
      sendPushSide().catch((e): NotifyOutcome => (console.error("notify push:", e instanceof Error ? e.message : e), "suppressed")),
      sendEmailSide().catch((e): NotifyOutcome => (console.error("notify email:", e instanceof Error ? e.message : e), "retry")),
    ]);
    // A retry re-sends only what's still due: channels already sent are in the log and throttled.
    if (sides.includes("retry")) return "retry";
    return sides.includes("delivered") ? "delivered" : "suppressed";
  } catch (e) {
    console.error("notify:", e instanceof Error ? e.message : e);
    return "retry";
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------- The look: dark card, color stripe, Inter Tight headlines (approved 2026-11-08) ---------- */

const C = { ink: "#0F0D0B", stage: "#1A1816", riser: "#26231F", paper: "#F5F1EC", smoke: "#A8A49E", dim: "#6F6B66", tungsten: "#FFB245", line: "#34302C" };
// The app's own type: Apple's system font first (SF Pro), then Geist / Inter Tight elsewhere.
const BODY = "-apple-system,BlinkMacSystemFont,'SF Pro Text',Geist,'Segoe UI',Helvetica,Arial,sans-serif";
const DISPLAY = "-apple-system,BlinkMacSystemFont,'SF Pro Display','Inter Tight','Helvetica Neue','Segoe UI',Arial,sans-serif";
const TZ = "America/Los_Angeles";

const part = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-US", { ...o, timeZone: TZ });
const clock = (iso: string) => `${part(iso, { hour: "numeric", minute: "2-digit" })} PT`;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** One row inside the card. Every block is its own table row so Outlook and Gmail keep the spacing. */
function block(b: Block): string {
  const row = (inner: string, pad = "0 28px 16px") => `<tr><td style="padding:${pad};font-family:${BODY};">${inner}</td></tr>`;
  switch (b.kind) {
    case "who": {
      const pic = b.photo
        ? `<img src="${esc(b.photo)}" width="52" height="52" alt="" style="display:block;width:52px;height:52px;border-radius:26px;object-fit:cover;border:0;">`
        : `<div style="width:52px;height:52px;border-radius:26px;background:#3A2E22;color:${C.paper};font-family:${DISPLAY};font-weight:600;font-size:22px;line-height:52px;text-align:center;">${esc(b.name.slice(0, 1).toUpperCase())}</div>`;
      return row(
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="52" style="width:52px;">${pic}</td><td style="padding-left:12px;font-family:${BODY};"><div style="font-size:15px;font-weight:500;color:${C.paper};">${esc(b.name)}</div><div style="font-size:13px;color:${C.smoke};padding-top:2px;">${esc(b.line)}</div></td></tr></table>`,
        "0 28px 18px",
      );
    }
    case "badge":
      return row(`<span style="display:inline-block;font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;background:#173332;color:#67E2DA;">${esc(b.text)}</span>`, "0 28px 12px");
    case "headline":
      return row(`<h1 style="margin:0;font-family:${DISPLAY};font-size:24px;line-height:1.2;font-weight:500;letter-spacing:-0.02em;color:${C.paper};">${esc(b.text)}</h1>`, "0 28px 12px");
    case "text":
      return row(`<p style="margin:0;font-size:15px;line-height:1.55;color:${C.smoke};">${esc(b.text)}</p>`);
    case "fine":
      return row(`<p style="margin:0;font-size:13px;line-height:1.5;color:${C.dim};">${esc(b.text)}</p>`);
    case "chips":
      return row(
        b.items
          .map((t) => `<span style="display:inline-block;margin:0 6px 6px 0;font-size:12px;padding:5px 10px;border-radius:999px;background:#33281A;color:#FFD08A;">${esc(t)}</span>`)
          .join(""),
        "0 28px 10px",
      );
    case "bubble":
      return row(`<div style="background:${C.riser};border-radius:18px 18px 18px 6px;padding:12px 14px;font-size:15px;line-height:1.5;color:${C.paper};">${esc(b.text)}</div>`);
    case "voice":
      return row(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.riser};border-radius:18px;"><tr><td width="26" style="padding:10px 0 10px 14px;width:26px;"><div style="width:26px;height:26px;border-radius:13px;background:${C.tungsten};color:${C.ink};font-size:11px;line-height:26px;text-align:center;">&#9654;</div></td><td style="padding:10px 14px 10px 10px;font-family:${BODY};font-size:14px;color:${C.paper};">Voice note${b.seconds ? `<span style="color:${C.smoke};"> &middot; ${mmss(b.seconds)}</span>` : ""}</td></tr></table>`,
      );
    case "jam": {
      const month = part(b.startsAt, { month: "short" }).toUpperCase();
      const day = part(b.startsAt, { day: "numeric" });
      const wd = part(b.startsAt, { weekday: "short" }).toUpperCase();
      const note = b.note ? `<div style="font-size:13px;color:${C.smoke};font-style:italic;padding-top:2px;">&ldquo;${esc(b.note)}&rdquo;</div>` : "";
      return row(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.riser};border-radius:18px;"><tr>
<td width="58" style="padding:12px 0 12px 12px;width:58px;" valign="middle"><table role="presentation" width="58" cellpadding="0" cellspacing="0" border="0" style="background:${C.ink};border-radius:12px;"><tr><td align="center" style="padding:6px 0;font-family:${BODY};"><div style="font-size:10px;letter-spacing:0.1em;color:${C.tungsten};">${month}</div><div style="font-family:${DISPLAY};font-weight:500;font-size:24px;line-height:1.1;color:${C.paper};">${day}</div><div style="font-size:10px;letter-spacing:0.1em;color:${C.tungsten};">${wd}</div></td></tr></table></td>
<td style="padding:12px 14px;font-family:${BODY};" valign="middle"><div style="font-size:15px;font-weight:600;color:${C.paper};">${clock(b.startsAt)}</div><div style="font-size:13px;color:${C.smoke};padding-top:2px;">${esc(b.place)}</div>${note}</td>
</tr></table>`,
      );
    }
    case "post":
      return row(
        `<div style="border:1px solid ${C.line};border-radius:16px;padding:12px 14px;"><div style="font-size:11px;letter-spacing:0.1em;color:${C.dim};text-transform:uppercase;">${esc(b.label)}</div><div style="font-size:15px;font-weight:600;color:${C.paper};padding-top:2px;">${esc(b.title)}</div>${b.line ? `<div style="font-size:13px;color:${C.smoke};padding-top:2px;">${esc(b.line)}</div>` : ""}</div>`,
      );
    case "band":
      return row(
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="76" style="width:76px;"><div style="width:76px;height:76px;border-radius:16px;background:#3A2E22;background-image:linear-gradient(140deg,#6B4A2A,#1A1816);color:${C.paper};font-family:${DISPLAY};font-weight:600;font-size:30px;line-height:76px;text-align:center;">${esc(b.name.slice(0, 1).toUpperCase())}</div></td><td style="padding-left:14px;font-family:${BODY};"><div style="font-size:12px;color:${C.smoke};">${esc(b.line)}</div><div style="font-family:${DISPLAY};font-weight:500;font-size:22px;line-height:1.2;letter-spacing:-0.02em;color:${C.paper};">${esc(b.name)}</div></td></tr></table>`,
        "0 28px 18px",
      );
  }
}

function render(e: Email) {
  const alt = e.alt ? `<td style="padding-left:18px;font-family:${BODY};"><a href="${APP_URL}${e.alt.path}" style="color:${C.smoke};font-size:14px;text-decoration:underline;">${esc(e.alt.label)}</a></td>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(e.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600&family=Geist:wght@400;600&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${C.ink};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(e.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.ink};"><tr><td align="center" style="padding:36px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
<tr><td align="center" style="padding:0 0 22px;"><img src="${APP_URL}/email/mixstro-lockup.png" width="122" height="24" alt="mixstro" style="display:block;border:0;width:122px;height:24px;"></td></tr>
<tr><td style="background:${C.stage};border-radius:22px;overflow:hidden;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td height="4" style="height:4px;line-height:4px;font-size:0;border-radius:22px 22px 0 0;background:${C.tungsten};background-image:linear-gradient(90deg,#F7BF77,#FFB245 30%,#FFACBA 60%,#B5C5FF 80%,#67E2DA);">&nbsp;</td></tr>
<tr><td height="26" style="height:26px;line-height:26px;font-size:0;">&nbsp;</td></tr>
${e.blocks.map(block).join("\n")}
<tr><td style="padding:8px 28px 28px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="background:${C.paper};border-radius:999px;"><a href="${APP_URL}${e.cta.path}" style="display:inline-block;padding:13px 22px;font-family:${BODY};font-size:15px;font-weight:600;color:${C.ink};text-decoration:none;border-radius:999px;white-space:nowrap;">${esc(e.cta.label)}</a></td>${alt}
</tr></table></td></tr>
</table></td></tr>
<tr><td align="center" style="padding:18px 8px 0;font-family:${BODY};font-size:12px;line-height:1.6;color:${C.dim};">
<span style="color:${C.smoke};">Mixstro &middot; Where musicians meet</span><br>You're getting this because of your Mixstro notification settings.<br><a href="${APP_URL}/settings/notifications" style="color:${C.smoke};">Change what we email you</a>
</td></tr></table></td></tr></table></body></html>`;
}

/** For previews and tests: the exact HTML an email goes out as. */
export const renderEmail = render;

/** The plain-text part, for clients that don't show HTML (and for spam filters). */
function plain(e: Email) {
  const lines = e.blocks.map((b) => {
    switch (b.kind) {
      case "who":
        return `${b.name} (${b.line})`;
      case "chips":
        return b.items.join(", ");
      case "bubble":
        return `“${b.text}”`;
      case "voice":
        return `Voice note${b.seconds ? ` (${mmss(b.seconds)})` : ""}`;
      case "jam":
        return `${part(b.startsAt, { weekday: "long", month: "short", day: "numeric" })}, ${clock(b.startsAt)} at ${b.place}${b.note ? `\n“${b.note}”` : ""}`;
      case "post":
        return `${b.label}: ${b.title}${b.line ? ` (${b.line})` : ""}`;
      case "band":
        return `${b.name} (${b.line})`;
      default:
        return b.text;
    }
  });
  const alt = e.alt ? `\n${e.alt.label}: ${APP_URL}${e.alt.path}` : "";
  return `${lines.join("\n\n")}\n\n${e.cta.label}: ${APP_URL}${e.cta.path}${alt}\n\nMixstro · Where musicians meet\nChange what we email you: ${APP_URL}/settings/notifications`;
}

/* ---------- Events: what each action tells the other person ---------- */

type Person = { id: string; first_name: string; username: string; main_instrument: string | null; instruments: string[]; neighborhood: string | null; avatar_url: string | null };

/** `strict`: a failed lookup throws (so the caller can retry) instead of looking like "nobody". */
async function people(ids: string[], strict = false) {
  const db = adminClient();
  if (!db) return new Map<string, Person>();
  const { data, error } = await db.from("profiles").select("id, first_name, username, main_instrument, instruments, neighborhood, avatar_url").in("id", ids);
  if (error && strict) throw new Error(`profile lookup: ${error.message}`);
  return new Map(((data ?? []) as Person[]).map((p) => [p.id, p]));
}

const plays = (p: Person) => (p.main_instrument ?? p.instruments?.[0] ?? "musician").toLowerCase();

/** "Bass, guitar · Echo Park" */
function line(p: Person) {
  const inst = [p.main_instrument, ...(p.instruments ?? [])].filter((x, i, a): x is string => Boolean(x) && a.indexOf(x) === i).slice(0, 2);
  const what = inst.length ? inst.map((x, i) => (i ? x.toLowerCase() : x[0].toUpperCase() + x.slice(1))).join(", ") : "Musician";
  return [what, p.neighborhood].filter(Boolean).join(" · ");
}

const who = (p: Person): Block => ({ kind: "who", photo: p.avatar_url?.startsWith("https://") ? p.avatar_url : null, name: p.first_name, line: line(p) });

/** The other person in a connection, and who's sending. */
async function across(connectionId: number, senderId: string, strict = false) {
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db.from("connections").select("from_id, to_id").eq("id", connectionId).maybeSingle<{ from_id: string; to_id: string }>();
  if (error && strict) throw new Error(`connection lookup: ${error.message}`);
  if (!data) return null;
  const otherId = data.from_id === senderId ? data.to_id : data.from_id;
  const map = await people([senderId, otherId], strict);
  const from = map.get(senderId);
  return from ? { from, otherId } : null;
}

/** Influences two people share, in the sender's order. */
async function sharedInfluences(a: string, b: string) {
  const { data } = await adminClient()!.from("influences").select("profile_id, artist_id, artist_name, rank").in("profile_id", [a, b]).order("rank");
  const rows = (data ?? []) as { profile_id: string; artist_id: string; artist_name: string }[];
  const theirs = new Set(rows.filter((r) => r.profile_id === b).map((r) => r.artist_id));
  return rows.filter((r) => r.profile_id === a && theirs.has(r.artist_id)).map((r) => r.artist_name);
}

/** Someone sent you a Connect. */
export async function notifyConnect(fromId: string, toId: string, note?: string | null, about?: string) {
  if (!emailEnabled()) return;
  const [map, shared] = await Promise.all([people([fromId]), sharedInfluences(fromId, toId)]);
  const from = map.get(fromId);
  if (!from) return;
  const n = shared.length;
  await notify(toId, {
    type: "connect",
    ref: fromId,
    throttleMinutes: 60 * 24 * 7,
    subject: `${from.first_name} wants to play with you`,
    preheader: note ? `"${note.length > 90 ? `${note.slice(0, 88)}…` : note}"` : n ? `${line(from)}. You both love ${shared[0]}.` : `${line(from)}. Have a listen and answer with one tap.`,
    blocks: [
      who(from),
      { kind: "headline", text: `${from.first_name} wants to play with you` },
      // Connected on one of your prompt answers: say which, above their note.
      ...(about ? [{ kind: "text" as const, text: `About your answer: ${about}` }] : []),
      ...(note ? [{ kind: "bubble" as const, text: note }] : []),
      { kind: "text", text: n ? `${from.first_name} sent you a Connect, and you share ${n} influence${n === 1 ? "" : "s"}. Have a listen, then answer with one tap: down to jam, send me a clip, or not the right fit.` : `${from.first_name} sent you a Connect. Have a listen, then answer with one tap: down to jam, send me a clip, or not the right fit.` },
      ...(n ? [{ kind: "chips" as const, items: [...shared.slice(0, 3), ...(n > 3 ? [`+${n - 3}`] : [])] }] : []),
    ],
    // Both answers live on their page (yes, send me a clip, or a kind no), so the email has one honest button.
    cta: { label: `Answer ${from.first_name}`, path: `/m/${from.username}` },
  });
}

/** They accepted your Connect: the chat is open. */
export async function notifyConnectBack(fromId: string, toId: string) {
  if (!emailEnabled()) return;
  const from = (await people([fromId])).get(fromId);
  if (!from) return;
  await notify(toId, {
    type: "connect",
    ref: `back:${fromId}`,
    throttleMinutes: 60 * 24 * 7,
    subject: `${from.first_name} said yes`,
    preheader: "You're connected. Say hi, send a clip, or plan a jam.",
    blocks: [
      who(from),
      { kind: "headline", text: `You and ${from.first_name} are connected` },
      { kind: "text", text: "Most good bands start with one message. Say hi, send a clip, or plan a jam." },
    ],
    cta: { label: "Open the chat", path: `/messages/${from.username}` },
  });
}

/** Did they write in this chat in the last 15 minutes? Then they're mid-conversation: a phone ping is enough. */
async function chattingNow(table: "messages" | "band_messages", column: "connection_id" | "band_id", id: number, profileId: string) {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await adminClient()!.from(table).select("id", { count: "exact", head: true }).eq(column, id).eq("sender_id", profileId).gte("created_at", since);
  return Boolean(count);
}

/**
 * A new message or voice note. A phone notification every time; an email at most once an hour
 * per chat, and not while they're mid-conversation.
 */
export async function notifyMessage(connectionId: number, senderId: string, preview: string | null, voiceSeconds: number | null = null): Promise<NotifyOutcome> {
  if (!emailEnabled()) return "suppressed";
  const x = await across(connectionId, senderId, true);
  if (!x) return "suppressed";
  const pushOnly = await chattingNow("messages", "connection_id", connectionId, x.otherId);
  const text = preview ? (preview.length > 280 ? `${preview.slice(0, 277)}…` : preview) : null;
  const short = text && text.length > 48 ? `${text.slice(0, 46).trimEnd()}…` : text;
  return notify(x.otherId, {
    type: "message",
    ref: String(connectionId),
    throttleMinutes: 60,
    pushThrottleMinutes: 0,
    pushOnly,
    subject: short ? `${x.from.first_name}: “${short}”` : `${x.from.first_name} sent you a voice note`,
    preheader: text ? `${x.from.first_name} wrote to you on Mixstro. Tap to reply.` : "Have a listen and reply on Mixstro.",
    blocks: [
      who(x.from),
      { kind: "headline", text: text ? `New message from ${x.from.first_name}` : `${x.from.first_name} sent you a voice note` },
      text ? { kind: "bubble", text } : { kind: "voice", seconds: voiceSeconds },
    ],
    cta: { label: "Reply", path: `/messages/${x.from.username}` },
    push: { title: x.from.first_name, body: text ?? (voiceSeconds ? `Voice note · ${mmss(voiceSeconds)}` : "Voice note") },
  });
}

const short = (iso: string) => `${part(iso, { weekday: "short" })} ${part(iso, { hour: "numeric", minute: "2-digit" })}`;

/** A jam invite (or a new time for one). */
export async function notifyJamInvite(connectionId: number, senderId: string, startsAt: string, place: string, newTime: boolean, note: string | null = null) {
  if (!emailEnabled()) return;
  const x = await across(connectionId, senderId);
  if (!x) return;
  const name = x.from.first_name;
  await notify(x.otherId, {
    type: "jam",
    subject: newTime ? `${name} suggested another time · ${short(startsAt)}` : `Jam with ${name} · ${short(startsAt)}`,
    preheader: `${place}. I'm in, or suggest a time.`,
    blocks: [who(x.from), { kind: "headline", text: newTime ? `${name} suggested another time` : `${name} wants to jam` }, { kind: "jam", startsAt, place, note }],
    cta: { label: "I'm in", path: `/messages/${x.from.username}` },
    alt: { label: "Suggest a time", path: `/messages/${x.from.username}` },
  });
}

/** A calendar file for an accepted jam (two hours, Pacific time shown by the calendar itself). */
function ics(jamId: number, startsAt: string, place: string, title: string) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(startsAt);
  const txt = (s: string) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mixstro//Jams//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:jam-${jamId}@mixstro.com`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + 2 * 3600_000))}`,
    `SUMMARY:${txt(title)}`,
    `LOCATION:${txt(place)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** They said yes to your jam. */
export async function notifyJamAccepted(jamId: number, accepterId: string) {
  if (!emailEnabled()) return;
  const db = adminClient();
  const { data: jam } = await db!.from("jams").select("connection_id, starts_at, place").eq("id", jamId).maybeSingle<{ connection_id: number; starts_at: string; place: string }>();
  if (!jam) return;
  const x = await across(jam.connection_id, accepterId);
  if (!x) return;
  const name = x.from.first_name;
  await notify(x.otherId, {
    type: "jam",
    subject: `It's on: jam with ${name} ${part(jam.starts_at, { weekday: "long" })}`,
    preheader: `${short(jam.starts_at)} · ${jam.place}. The calendar invite is attached.`,
    blocks: [
      { kind: "badge", text: "It's on" },
      { kind: "headline", text: `You're jamming with ${name}` },
      { kind: "jam", startsAt: jam.starts_at, place: jam.place },
      { kind: "text", text: "We'll ask you both afterwards how it went. Only you two see the answers." },
      { kind: "fine", text: "Open the attached invite to add it to your calendar." },
    ],
    cta: { label: "Open the chat", path: `/messages/${x.from.username}` },
    attachments: [{ filename: "jam.ics", content: Buffer.from(ics(jamId, jam.starts_at, jam.place, `Jam with ${name}`)).toString("base64"), content_type: "text/calendar" }],
  });
}

const KIND: Record<string, string> = { band_seeking: "Band seeking", session: "Session", collab: "Collab" };

/** Someone answered your Board post. */
export async function notifyBoardReply(postId: number, fromId: string, authorId: string, note: string | null) {
  if (!emailEnabled()) return;
  const db = adminClient();
  const [{ data: post }, map] = await Promise.all([
    db!.from("board_posts").select("title, kind, neighborhood, paid, pay").eq("id", postId).maybeSingle<{ title: string; kind: string; neighborhood: string | null; paid: boolean; pay: string | null }>(),
    people([fromId]),
  ]);
  const from = map.get(fromId);
  if (!post || !from) return;
  await notify(authorId, {
    type: "board",
    ref: String(postId),
    throttleMinutes: 60,
    subject: `${from.first_name} answered “${post.title}”`,
    preheader: line(from),
    blocks: [
      { kind: "post", label: `Your post · ${KIND[post.kind] ?? "Board"}`, title: post.title, line: [post.neighborhood, post.paid ? post.pay || "Paid" : null].filter(Boolean).join(" · ") },
      who(from),
      note ? { kind: "bubble", text: note } : { kind: "text", text: `${from.first_name} (${plays(from)}) answered with their profile.` },
    ],
    cta: { label: `See ${from.first_name}'s music`, path: `/m/${from.username}` },
    alt: { label: "All answers", path: `/board/${postId}` },
  });
}

/** Someone tagged you as a bandmate: confirm your spot. */
export async function notifyBandInvite(fromId: string, toId: string, token: string) {
  if (!emailEnabled()) return;
  const db = adminClient()!;
  const [{ data: inv }, map] = await Promise.all([
    db.from("band_invites").select("band_id, bands(name)").eq("token", token).maybeSingle<{ band_id: number; bands: { name: string } | null }>(),
    people([fromId]),
  ]);
  const from = map.get(fromId);
  const band = inv?.bands?.name;
  if (!from || !band || !inv) return;
  const { data: members } = await db.from("band_members").select("profile_id, projects(start_year, end_year)").eq("band_id", inv.band_id);
  const rows = (members ?? []) as unknown as { profile_id: string; projects: { start_year: number; end_year: number | null } | null }[];
  const yrs = rows.find((m) => m.profile_id === fromId)?.projects;
  const years = yrs ? (yrs.end_year == null ? `${yrs.start_year} to now` : yrs.end_year === yrs.start_year ? String(yrs.start_year) : `${yrs.start_year} to ${yrs.end_year}`) : null;
  const count = rows.length ? `${rows.length} member${rows.length === 1 ? "" : "s"}` : null;
  await notify(toId, {
    type: "connect",
    ref: `band:${token}`,
    throttleMinutes: 60 * 24 * 30,
    subject: `${from.first_name} added you to ${band}`,
    preheader: "Confirm your spot and it shows on your profile too.",
    blocks: [
      { kind: "band", name: band, line: [years, count].filter(Boolean).join(" · ") || "Band" },
      { kind: "headline", text: `${from.first_name} added you to ${band}` },
      { kind: "text", text: "Confirm your spot and the band shows on your profile too, with everyone who played in it." },
    ],
    cta: { label: "Confirm your spot", path: `/join/${token}` },
    alt: { label: "I wasn't in this band", path: `/join/${token}` },
  });
}

/** Someone opened the band link and asked to join: tell the band's current members. Once per person. */
export async function notifyBandRequest(askerId: string, token: string) {
  if (!emailEnabled()) return;
  const db = adminClient()!;
  const { data: inv } = await db.from("band_invites").select("band_id, bands(name)").eq("token", token).maybeSingle<{ band_id: number; bands: { name: string } | null }>();
  const band = inv?.bands?.name;
  if (!inv || !band) return;
  const [{ data: members }, map] = await Promise.all([
    db.from("band_members").select("profile_id, projects(end_year)").eq("band_id", inv.band_id),
    people([askerId]),
  ]);
  const asker = map.get(askerId);
  if (!asker) return;
  const current = ((members ?? []) as unknown as { profile_id: string; projects: { end_year: number | null } | null }[]).filter((m) => m.projects?.end_year === null && m.profile_id !== askerId);
  await Promise.all(
    current.map((m) =>
      notify(m.profile_id, {
        type: "connect",
        ref: `bandask:${inv.band_id}:${askerId}`,
        throttleMinutes: 60 * 24 * 30,
        subject: `${asker.first_name} wants to join ${band}`,
        preheader: "They opened your band link. Let them in with one tap.",
        blocks: [
          who(asker),
          { kind: "headline", text: `${asker.first_name} wants to join ${band}` },
          { kind: "text", text: "They opened your band link. Once a bandmate says yes, they're on the page and in the band chat." },
        ],
        cta: { label: "Answer", path: `/bands/${inv.band_id}` },
      }),
    ),
  );
}

/** A bandmate let you in. */
export async function notifyBandApproved(bandId: number, requestId: number, byId: string) {
  if (!emailEnabled()) return;
  const db = adminClient()!;
  const [{ data: req }, { data: band }, map] = await Promise.all([
    db.from("band_join_requests").select("profile_id, status").eq("id", requestId).eq("band_id", bandId).maybeSingle<{ profile_id: string; status: string }>(),
    db.from("bands").select("name").eq("id", bandId).maybeSingle<{ name: string }>(),
    people([byId]),
  ]);
  const by = map.get(byId);
  if (!req || req.status !== "approved" || !band || !by) return;
  await notify(req.profile_id, {
    type: "connect",
    ref: `bandin:${bandId}`,
    throttleMinutes: 60 * 24 * 30,
    subject: `You're in ${band.name}`,
    preheader: `${by.first_name} confirmed your spot.`,
    blocks: [
      { kind: "band", name: band.name, line: "Your band" },
      { kind: "headline", text: `You're in ${band.name}` },
      { kind: "text", text: `${by.first_name} confirmed your spot. The band is on your profile now, and you're in the band chat.` },
    ],
    cta: { label: "Open the band", path: `/bands/${bandId}` },
  });
}

/* ---------- Reminders (sent by the scheduled job, src/lib/reminders.ts) ---------- */

/** #4 Your turn: their message has waited 48 hours for an answer. Once per message. */
export async function notifyYourTurn(connectionId: number, messageId: number, senderId: string, preview: string | null) {
  const x = await across(connectionId, senderId);
  if (!x) return;
  const name = x.from.first_name;
  const text = preview ? (preview.length > 140 ? `${preview.slice(0, 137)}…` : preview) : null;
  await notify(x.otherId, {
    type: "message",
    ref: `nudge:${messageId}`,
    throttleMinutes: 60 * 24 * 30,
    subject: `${name} is waiting on your reply`,
    preheader: "A quick answer keeps things moving, even if it's a no.",
    blocks: [
      who(x.from),
      { kind: "headline", text: `Your turn with ${name}` },
      text ? { kind: "bubble", text } : { kind: "voice", seconds: null },
      { kind: "text", text: "A quick answer keeps things moving, even if it's a no. Easy replies are one tap away in the chat." },
    ],
    cta: { label: "Reply", path: `/messages/${x.from.username}` },
    push: { title: `Your turn with ${name}`, body: text ? `“${text}”` : `${name} sent you a voice note 2 days ago.` },
  });
}

/** #12 A musician you're looking for just joined nearby. At most one a day (the job checks). */
export async function notifyRoleAlert(recipientId: string, joinerId: string, role: string, why: string, miles: number) {
  const from = (await people([joinerId])).get(joinerId);
  if (!from) return;
  const where = miles < 1 ? "nearby" : `${Math.round(miles)} mi away`;
  const what = nounFor(role);
  const head = `${/^[aeiou]/.test(what) ? "An" : "A"} ${what} ${why} just joined ${where}`;
  await notify(recipientId, {
    type: "alerts",
    ref: `who:${joinerId}`,
    throttleMinutes: 60 * 24 * 30,
    subject: head,
    preheader: `${from.first_name} · ${line(from)}`,
    blocks: [{ kind: "badge", text: "New nearby" }, who(from), { kind: "headline", text: head }],
    cta: { label: `See ${from.first_name}'s music`, path: `/m/${from.username}` },
    alt: { label: "Change these alerts", path: "/settings/notifications" },
  });
}

/**
 * Someone nearby opened (or renewed) an opening for what you play. One per opening and renewal
 * (the intent key), at most three a week (opening_alert_targets), and only if alerts are on.
 */
export async function notifyOpening(recipientId: string, postId: number, authorId: string, miles: number | null): Promise<NotifyOutcome> {
  const db = adminClient();
  if (!db) return "suppressed";
  const [{ data: post, error: postError }, map] = await Promise.all([
    // "*" so it reads the same before and after the remote column exists.
    db.from("board_posts").select("*").eq("id", postId).maybeSingle<{ title: string; needed_role: string; offered_role: string | null; rehearsal_days: string[]; status: string; remote?: boolean }>(),
    people([authorId], true),
  ]);
  if (postError) throw new Error(`post lookup: ${postError.message}`);
  const from = map.get(authorId);
  if (!post || post.status !== "open" || !from) return "suppressed";
  const remote = Boolean(post.remote);
  const where = remote ? null : miles == null || miles <= 1 ? "nearby" : `${Math.round(miles)} mi away`;
  const asker = post.offered_role ? `${/^[aeiou]/i.test(nounFor(post.offered_role)) ? "An" : "A"} ${nounFor(post.offered_role)}` : from.first_name;
  const head = remote
    ? `${asker} is looking for a ${nounFor(post.needed_role)}, remote`
    : `${asker} ${where} is looking for a ${nounFor(post.needed_role)}`;
  return notify(recipientId, {
    type: "alerts",
    ref: `opening:${postId}`,
    throttleMinutes: 60 * 24 * 7,
    subject: head,
    preheader: [post.title, post.rehearsal_days?.length ? `Rehearses ${post.rehearsal_days.join("/")}` : null].filter(Boolean).join(" · "),
    blocks: [{ kind: "badge", text: remote ? "Remote opening" : "Opening near you" }, who(from), { kind: "headline", text: head }],
    cta: { label: "See the opening", path: `/board/${postId}` },
    alt: { label: "Change these alerts", path: "/settings/notifications" },
  });
}

/**
 * Three weeks away: you drop out of Today and search at 30 days. One tap back keeps you in.
 * Email only by default (the "Weekly digest" setting governs it); once per stretch away.
 */
export async function notifyStillLooking(recipientId: string, awaySince: string) {
  const me = (await people([recipientId])).get(recipientId);
  if (!me) return;
  await notify(recipientId, {
    type: "digest",
    ref: `still:${awaySince}`,
    throttleMinutes: 60 * 24 * 60,
    subject: `Still looking for musicians, ${me.first_name}?`,
    preheader: "Open Mixstro once this week to stay in search.",
    blocks: [
      { kind: "badge", text: "Quick check-in" },
      { kind: "headline", text: "Still looking?" },
      { kind: "text", text: "It's been three weeks. To keep search full of people who answer, profiles drop out of Today and search after 30 days away. Your public page and your chats stay." },
      { kind: "text", text: "Open Mixstro once and you're back in. If you found your people, nice. Nothing to do." },
    ],
    cta: { label: "I'm still looking", path: "/discover" },
    alt: { label: "Email settings", path: "/settings/notifications" },
    push: { title: "Still looking for musicians?", body: "Open Mixstro once this week to stay in search." },
  });
}

/** An accepted jam starts in about two hours. Sent to both players. */
export async function notifyJamSoon(jamId: number, recipientId: string, otherId: string, startsAt: string, place: string) {
  const other = (await people([otherId])).get(otherId);
  if (!other) return;
  await notify(recipientId, {
    type: "jam",
    ref: `soon:${jamId}`,
    throttleMinutes: 60 * 24 * 30,
    subject: `Jam with ${other.first_name} at ${clock(startsAt)}`,
    preheader: `${place}. Running late? Let them know in the chat.`,
    blocks: [who(other), { kind: "headline", text: `Jam with ${other.first_name} today` }, { kind: "jam", startsAt, place }],
    cta: { label: "Open the chat", path: `/messages/${other.username}` },
    push: { title: `Jam with ${other.first_name} at ${clock(startsAt)}`, body: place },
  });
}

/** A band rehearsal starts in about two hours. Sent to members who are in or haven't answered. */
export async function notifyRehearsalSoon(rehearsalId: number, recipientId: string, bandId: number, bandName: string, startsAt: string, place: string) {
  await notify(recipientId, {
    type: "jam",
    ref: `reh:${rehearsalId}`,
    throttleMinutes: 60 * 24 * 30,
    subject: `${bandName} rehearsal at ${clock(startsAt)}`,
    preheader: `${place}. Can't make it? Say so in Your band.`,
    blocks: [{ kind: "badge", text: "Rehearsal today" }, { kind: "band", name: bandName, line: place }, { kind: "jam", startsAt, place }],
    cta: { label: "Open Your band", path: `/bands/${bandId}` },
    push: { title: `${bandName} rehearsal at ${clock(startsAt)}`, body: place },
  });
}

/* ---------- Bands ---------- */

/** The band's name and its current members other than `exceptId`. */
async function bandAudience(bandId: number, exceptId: string) {
  const db = adminClient();
  if (!db) return null;
  const [{ data: band }, { data: rows }] = await Promise.all([
    db.from("bands").select("name").eq("id", bandId).maybeSingle<{ name: string }>(),
    db.from("band_members").select("profile_id, projects(end_year)").eq("band_id", bandId),
  ]);
  if (!band) return null;
  const ids = ((rows ?? []) as unknown as { profile_id: string; projects: { end_year: number | null } | null }[])
    .filter((r) => r.projects && r.projects.end_year === null && r.profile_id !== exceptId)
    .map((r) => r.profile_id);
  return { name: band.name, ids };
}

/** A message or voice note in the band chat. A phone notification every time; an email at most once an hour per band chat. */
export async function notifyBandMessage(bandId: number, senderId: string, preview: string | null, voiceSeconds: number | null = null) {
  if (!emailEnabled()) return;
  const [aud, map] = await Promise.all([bandAudience(bandId, senderId), people([senderId])]);
  const from = map.get(senderId);
  if (!aud || !from || !aud.ids.length) return;
  const text = preview ? (preview.length > 280 ? `${preview.slice(0, 277)}…` : preview) : null;
  const short = text && text.length > 48 ? `${text.slice(0, 46).trimEnd()}…` : text;
  await Promise.all(
    aud.ids.map(async (id) =>
      notify(id, {
        type: "message",
        ref: `band:${bandId}`,
        throttleMinutes: 60,
        pushThrottleMinutes: 0,
        pushOnly: await chattingNow("band_messages", "band_id", bandId, id),
        subject: short ? `${aud.name} · ${from.first_name}: “${short}”` : `${from.first_name} sent ${aud.name} a voice note`,
        preheader: `In your ${aud.name} band chat.`,
        blocks: [{ kind: "band", name: aud.name, line: "Band chat" }, who(from), text ? { kind: "bubble", text } : { kind: "voice", seconds: voiceSeconds }],
        cta: { label: "Open the band chat", path: `/messages/b/${bandId}` },
        push: { title: `${aud.name} · ${from.first_name}`, body: text ?? (voiceSeconds ? `Voice note · ${mmss(voiceSeconds)}` : "Voice note") },
      }),
    ),
  );
}

/** Someone outside the band wrote to it ("Message the band"). */
export async function notifyBandNote(bandId: number, senderId: string, note: string) {
  if (!emailEnabled()) return;
  const [aud, map] = await Promise.all([bandAudience(bandId, senderId), people([senderId])]);
  const from = map.get(senderId);
  if (!aud || !from || !aud.ids.length) return;
  await Promise.all(
    aud.ids.map((id) =>
      notify(id, {
        type: "message",
        ref: `band-note:${bandId}:${senderId}`,
        throttleMinutes: 60 * 24,
        subject: `${from.first_name} wrote to ${aud.name}`,
        preheader: line(from),
        blocks: [{ kind: "band", name: aud.name, line: "A note for the band" }, who(from), { kind: "bubble", text: note }],
        cta: { label: "Open the band chat", path: `/messages/b/${bandId}` },
        alt: { label: `See ${from.first_name}'s music`, path: `/m/${from.username}` },
        push: { title: `${from.first_name} wrote to ${aud.name}`, body: note.slice(0, 120) },
      }),
    ),
  );
}

/* ---------- Safety alerts to the Mixstro team ---------- */

const REASON: Record<string, string> = {
  fake: "Fake profile or impersonation",
  harassment: "Harassment or threats",
  spam: "Spam or scams",
  inappropriate: "Inappropriate content",
  other: "Something else",
};

/**
 * Someone blocked or reported a member: email the team right away. The team is whoever is in
 * public.pulse_viewers (plus SAFETY_ALERT_TO, if set). Ignores notification settings and
 * throttles on purpose. Never throws.
 */
export async function notifySafety(kind: "block" | "report", reporterId: string, reportedId: string) {
  try {
    const db = adminClient();
    const key = process.env.RESEND_API_KEY;
    if (!db || !key) return;
    // Only for a row that really exists, filed in the last 10 minutes, so this can't be used to spam the team.
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    let reason: string | undefined;
    let details: string | null = null;
    if (kind === "block") {
      const { data } = await db.from("blocks").select("blocked_id").eq("blocker_id", reporterId).eq("blocked_id", reportedId).maybeSingle();
      if (!data) return;
    } else {
      const { data } = await db
        .from("reports")
        .select("reason, details")
        .eq("reporter_id", reporterId)
        .eq("reported_id", reportedId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ reason: string; details: string | null }>();
      if (!data) return;
      reason = data.reason;
      details = data.details;
    }
    const [map, { data: team }] = await Promise.all([people([reporterId, reportedId]), db.from("pulse_viewers").select("profile_id")]);
    const reporter = map.get(reporterId);
    const reported = map.get(reportedId);
    if (!reporter || !reported) return;

    const emails = new Set((process.env.SAFETY_ALERT_TO ?? "").split(",").map((s) => s.trim()).filter(Boolean));
    for (const row of (team ?? []) as { profile_id: string }[]) {
      const { data } = await db.auth.admin.getUserById(row.profile_id);
      if (data?.user?.email) emails.add(data.user.email);
    }
    if (!emails.size) return;

    const what = kind === "report" ? `reported ${reported.first_name}` : `blocked ${reported.first_name}`;
    const email: Email = {
      type: "alerts",
      subject: `Safety: @${reporter.username} ${what}`,
      preheader: kind === "report" ? REASON[reason ?? ""] ?? "A new report" : "A new block",
      blocks: [
        { kind: "badge", text: kind === "report" ? "New report" : "New block" },
        who(reported),
        { kind: "headline", text: `@${reported.username} was ${kind === "report" ? "reported" : "blocked"}` },
        { kind: "text", text: `By @${reporter.username} (${reporter.first_name}).${kind === "report" ? ` Reason: ${REASON[reason ?? ""] ?? reason ?? "not given"}.` : ""}` },
        ...(details ? [{ kind: "bubble" as const, text: details }] : []),
        { kind: "fine", text: "Every block and report is emailed to the Mixstro team. Rows are in the blocks and reports tables in Supabase." },
      ],
      cta: { label: `Open @${reported.username}'s profile`, path: `/m/${reported.username}` },
    };
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [...emails], subject: email.subject, html: render(email), text: plain(email) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("notifySafety: Resend", res.status, await res.text().catch(() => ""));
  } catch (e) {
    console.error("notifySafety:", e);
  }
}
