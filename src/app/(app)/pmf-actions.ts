"use server";

import { getViewer } from "@/lib/people";

/** The few things we count that no other table records. Never throws. */
export async function logEvent(name: "shared_profile" | "get_started_opened" | "get_started_dismissed", props: Record<string, string> = {}) {
  try {
    const viewer = await getViewer();
    if (!viewer) return;
    await viewer.supabase.from("events").insert({ profile_id: viewer.id, name, props });
  } catch {
    // Counting is never worth an error on screen.
  }
}

/** "Send feedback" in Settings. Shows up on Pulse. */
export async function sendFeedback(body: string) {
  const text = body.trim().slice(0, 2000);
  if (text.length < 2) return { error: "Write a few words first." };
  const viewer = await getViewer();
  if (!viewer) return { error: "You're signed out." };
  const { error } = await viewer.supabase.from("feedback").insert({ profile_id: viewer.id, kind: "note", body: text });
  return error ? { error: "That didn't send. Try again." } : {};
}
