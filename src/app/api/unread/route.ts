import { NextResponse } from "next/server";
import { bandUnread } from "@/lib/band-hub";
import { incomingCountStrict, yourTurnChats } from "@/lib/people";

export const dynamic = "force-dynamic";

/**
 * The number on the Messages tab: 1:1 chats waiting on you, Connect requests you haven't answered,
 * plus unread band chat messages.
 * Signed out (the demo) it counts the sample chats, so the badge shows there too.
 *
 * Counts only: no profiles, photos or previews are loaded. If a read fails it answers 503
 * and the badge keeps the last number it had, rather than showing 0 and hiding real messages.
 */
export async function GET() {
  try {
    const [chats, asks, bands] = await Promise.all([yourTurnChats(), incomingCountStrict(), bandUnread()]);
    return NextResponse.json({ count: chats + asks + bands }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
