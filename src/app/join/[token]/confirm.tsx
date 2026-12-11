"use client";

import { useState } from "react";
import { Button, Field } from "@/components/ui";
import { confirmSpot, declineSpot } from "../actions";

export function ConfirmSpot({ token, band, canDecline, shared }: { token: string; band: string; canDecline: boolean; shared?: boolean }) {
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await confirmSpot(token, role);
        setBusy(false);
        if (res?.error) setError(res.error);
      }}
    >
      <Field id="role" label={shared ? `What do you play in ${band}?` : `What did you play in ${band}?`} value={role} maxLength={80} onChange={(e) => setRole(e.target.value)} placeholder="Bass, vocals" />
      <Button type="submit" disabled={busy} className="h-12 text-body">
        {busy ? (shared ? "Asking…" : "Confirming…") : shared ? "Ask to join" : "Confirm your spot"}
      </Button>
      {canDecline && (
        <button type="button" onClick={() => declineSpot(token)} className="text-subhead text-smoke underline underline-offset-4 self-center">
          I wasn&apos;t in this band
        </button>
      )}
      {error && <p role="alert" className="text-footnote text-danger text-center">{error}</p>}
    </form>
  );
}
