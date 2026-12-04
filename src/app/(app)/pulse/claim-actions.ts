"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/people";

/** Pulse: approve or reject band claims, act on removal requests. The database checks you're a Pulse viewer. */

const ID = /^\d{1,18}$/;

/** `revision` is the version of the claim the reviewer looked at; if it changed since, nothing is approved. */
export async function decideClaim(id: string, approve: boolean, revision: number): Promise<{ error?: string }> {
  if (!ID.test(id) || !Number.isInteger(revision) || revision < 0) return { error: "Bad id." };
  const viewer = await getViewer();
  if (!viewer) return { error: "Signed out." };
  const { error } = await viewer.supabase.rpc("decide_claim", { p_claim: Number(id), p_approve: approve, p_revision: revision });
  if (error) {
    const m = error.message;
    if (m.includes("taken") || m.includes("already claimed")) return { error: "Someone else already has that spot." };
    if (m.includes("changed")) return { error: "They changed their claim. Reload and check it again." };
    if (m.includes("no proof")) return { error: "No proof link yet." };
    return { error: "That didn't work. Try again." };
  }
  revalidatePath("/pulse");
  return {};
}

export async function resolveRemoval(id: string, remove: boolean): Promise<{ error?: string }> {
  if (!ID.test(id)) return { error: "Bad id." };
  const viewer = await getViewer();
  if (!viewer) return { error: "Signed out." };
  const { error } = await viewer.supabase.rpc("resolve_band_removal", { p_request: Number(id), p_remove: remove });
  if (error) return { error: "That didn't work. Try again." };
  revalidatePath("/pulse");
  return {};
}
