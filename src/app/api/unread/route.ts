import { NextResponse } from "next/server";
import { getMyBands } from "@/lib/band-hub";
import { getThreads } from "@/lib/people";

export const dynamic = "force-dynamic";

/**
 * The number on the Messages tab: 1:1 chats waiting on you plus unread band chat messages.
 * Signed out (the demo) it counts the sample chats, so the badge shows there too.
 */
export async function GET() {
  const [{ threads }, bands] = await Promise.all([getThreads().catch(() => ({ threads: [] })), getMyBands().catch(() => [])]);
  const count = threads.filter((t) => t.yourTurn).length + bands.reduce((n, b) => n + (b.unread || 0), 0);
  return NextResponse.json({ count }, { headers: { "Cache-Control": "private, no-store" } });
}
