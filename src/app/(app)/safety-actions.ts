"use server";

import { after } from "next/server";
import { deleteAccountNow } from "@/lib/account-deletion";
import { notifySafety } from "@/lib/notify";
import { getViewer } from "@/lib/people";
import { adminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tells the Mixstro team about a block or report you just filed. */
export async function alertSafetyTeam(kind: "block" | "report", reportedId: string) {
  const viewer = await getViewer();
  if (!viewer || !UUID.test(reportedId) || (kind !== "block" && kind !== "report")) return;
  // notifySafety checks the block or report row exists before sending anything.
  after(() => notifySafety(kind, viewer.id, reportedId));
}

/**
 * Deletes your account and everything in it, on the server (see src/lib/account-deletion.ts).
 * Needs a live session: an expired one is asked to sign in again rather than told it worked.
 */
export async function deleteMyAccount(): Promise<{ error?: string; signIn?: boolean }> {
  const viewer = await getViewer();
  if (!viewer) return { signIn: true, error: "Your session ended. Sign in again, then delete your account." };
  const result = await deleteAccountNow(viewer.id);
  if (!result.done) {
    return { error: "We couldn't finish deleting your account. Try again in a minute. If it still fails, we'll finish it for you within the hour." };
  }
  return {};
}

export type BlockedPerson = { id: string; name: string; username: string; photo: string | null };

/**
 * The people you've blocked, newest first, for Settings > Blocked. Blocked profiles are hidden
 * from you by the database on purpose, so their name and photo come from the server, and only
 * for rows in your own block list.
 */
export async function getBlockedPeople(): Promise<{ people: BlockedPerson[]; error?: string }> {
  const viewer = await getViewer();
  if (!viewer) return { people: [], error: "Your session ended. Sign in again and try once more." };
  const { data: rows, error } = await viewer.supabase
    .from("blocks")
    .select("blocked_id, created_at")
    .eq("blocker_id", viewer.id)
    .order("created_at", { ascending: false });
  if (error) return { people: [], error: "That didn't load. Check your connection and try again." };
  const ids = (rows ?? []).map((r) => r.blocked_id as string);
  const admin = adminClient();
  if (!ids.length || !admin) return { people: [] };
  const { data: profiles } = await admin.from("profiles").select("id, first_name, username, avatar_url").in("id", ids);
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return {
    people: ids.flatMap((id) => {
      const p = byId.get(id);
      return p ? [{ id, name: (p.first_name as string) || (p.username as string), username: p.username as string, photo: (p.avatar_url as string | null) ?? null }] : [];
    }),
  };
}
