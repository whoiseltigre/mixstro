import { adminClient } from "./notify";

/**
 * Deleting an account, on the server, in an order that can always be finished:
 *
 * 1. Record the request and claim this run (claim_account_deletion), so an interrupted run is
 *    picked up again by the 15-minute reminder job (resumeDeletions below), two runs never work
 *    the same account at once, and the account can't upload anything new from here on.
 * 2. Remove every stored file, a page at a time: clips, photos, voice notes in DMs and bands,
 *    and the other person's voice notes in chats with them (those chats go too).
 * 3. Hand files that stay (band photos) over to no one, so Auth can delete the account.
 * 4. Delete the account in Auth. The profile and everything under it cascades.
 * 5. Scan once more (anything that landed mid-run), check nothing is left, mark it complete.
 *
 * Every step is safe to repeat, so retrying after any failure just carries on.
 */

export type DeletionResult = { done: true } | { done: false; error: string };

const PAGE = 500;
const CHUNK = 100;
const MAX_ROUNDS = 40;

export async function deleteAccountNow(uid: string): Promise<DeletionResult> {
  const db = adminClient();
  if (!db) return { done: false, error: "deletion is not set up on this server" };

  const { data: row, error: readErr } = await db.from("account_deletions").select("completed_at, attempts").eq("profile_id", uid).maybeSingle();
  if (readErr) return { done: false, error: readErr.message };
  if (row?.completed_at) return { done: true };
  const claim = await db.rpc("claim_account_deletion", { p_uid: uid });
  if (claim.error?.code === "PGRST202") {
    // The claim function isn't in this database yet (SQL not run): the old way, one record.
    const { error: recErr } = await db
      .from("account_deletions")
      .upsert({ profile_id: uid, attempts: (row?.attempts ?? 0) + 1, last_error: null }, { onConflict: "profile_id" });
    if (recErr) return { done: false, error: recErr.message };
  } else if (claim.error) {
    return { done: false, error: claim.error.message };
  } else if (claim.data == null) {
    return { done: false, error: "another run is deleting this account right now" };
  }

  const fail = async (step: string, message: string): Promise<DeletionResult> => {
    // Releases the claim, so the next run can carry on without waiting it out.
    await db.from("account_deletions").update({ last_error: `${step}: ${message}`.slice(0, 500) }).eq("profile_id", uid);
    await db.from("account_deletions").update({ claimed_at: null }).eq("profile_id", uid); // no-op error before the SQL runs
    console.error("account deletion:", step, message);
    return { done: false, error: message };
  };

  /** Removes every file of the account, a page at a time. Returns an error message, or null. */
  const removeFiles = async (): Promise<string | null> => {
    for (let round = 0; ; round++) {
      if (round >= MAX_ROUNDS) return "files: more files than one run can remove; the next run continues";
      const { data, error } = await db.rpc("account_files", { p_uid: uid, p_limit: PAGE });
      if (error) return `list files: ${error.message}`;
      const files = (data ?? []) as { bucket_id: string; name: string }[];
      if (!files.length) return null;
      const byBucket = new Map<string, string[]>();
      for (const f of files) byBucket.set(f.bucket_id, [...(byBucket.get(f.bucket_id) ?? []), f.name]);
      for (const [bucket, names] of byBucket) {
        for (let i = 0; i < names.length; i += CHUNK) {
          const { error: rmErr } = await db.storage.from(bucket).remove(names.slice(i, i + CHUNK));
          if (rmErr) return `remove ${bucket}: ${rmErr.message}`;
        }
      }
    }
  };

  try {
    const first = await removeFiles();
    if (first) return fail("files", first);

    const { error: relErr } = await db.rpc("release_account_files", { p_uid: uid });
    if (relErr) return fail("release files", relErr.message);

    const { error: authErr } = await db.auth.admin.deleteUser(uid);
    // Already gone (a run that stopped right after this step) counts as done.
    if (authErr && !/not.?found/i.test(authErr.message)) return fail("delete account", authErr.message);

    // Anything uploaded while the run was underway goes too, and nothing may be left.
    const again = await removeFiles();
    if (again) return fail("files after delete", again);
    const { data: left, error: leftErr } = await db.rpc("account_files", { p_uid: uid, p_limit: 1 });
    if (leftErr) return fail("final check", leftErr.message);
    if ((left ?? []).length) return fail("final check", "files still present");

    // Only report done once the record says so; otherwise the next run finishes the bookkeeping.
    const { error: doneErr } = await db.from("account_deletions").update({ completed_at: new Date().toISOString(), last_error: null }).eq("profile_id", uid);
    if (doneErr) return fail("record completion", doneErr.message);
    return { done: true };
  } catch (e) {
    return fail("unexpected", e instanceof Error ? e.message : String(e));
  }
}

/** Finishes deletions that stopped partway (called by the reminder job). */
export async function resumeDeletions(): Promise<number> {
  const db = adminClient();
  if (!db) return 0;
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await db
    .from("account_deletions")
    .select("profile_id")
    .is("completed_at", null)
    .lt("requested_at", since)
    .lt("attempts", 20)
    .order("requested_at")
    .limit(5);
  let done = 0;
  for (const r of (data ?? []) as { profile_id: string }[]) if ((await deleteAccountNow(r.profile_id)).done) done++;
  await reportStuckDeletions();
  return done;
}

/**
 * Deletions an operator needs to look at: out of retries (20 attempts), or still open after a
 * day. Logged on every reminder run as one line without personal data, so a log alert can
 * catch it. To resume one safely, reset its `attempts` to 0 in account_deletions; the next
 * run carries on from where it stopped.
 */
export async function reportStuckDeletions(): Promise<{ exhausted: number; aged: number }> {
  const db = adminClient();
  if (!db) return { exhausted: 0, aged: 0 };
  const day = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [{ count: exhausted }, { count: aged }] = await Promise.all([
    db.from("account_deletions").select("profile_id", { count: "exact", head: true }).is("completed_at", null).gte("attempts", 20),
    db.from("account_deletions").select("profile_id", { count: "exact", head: true }).is("completed_at", null).lt("requested_at", day),
  ]);
  const result = { exhausted: exhausted ?? 0, aged: aged ?? 0 };
  if (result.exhausted || result.aged) console.error(`[account-deletion] needs an operator: ${result.exhausted} out of retries, ${result.aged} open over 24h`);
  return result;
}
