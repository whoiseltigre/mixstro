"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { LinkMark } from "@/components/profile-extras";
import { toast } from "@/components/toast";
import { LINKS_MAX, LINK_LABEL, cleanLink, linkHost, linkKind } from "@/lib/profile-links";
export { PAID_OPEN_TO } from "@/lib/profile-links";
import { createClient, sessionUser } from "@/lib/supabase/client";

const LOCAL = "mixstro:links";

type Mine = { links: string[]; rate: string };

function readLocal(): Mine {
  try {
    return { links: [], rate: "", ...JSON.parse(localStorage.getItem(LOCAL) ?? "{}") };
  } catch {
    return { links: [], rate: "" };
  }
}

/** Your links and starting price: Supabase when signed in, the browser in demo mode. Each change saves straight away. */
function useMine() {
  const [mine, setMine] = useState<Mine | null>(null);
  // One save at a time, so two quick removals can't each start from the same old list.
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const user = supabase ? await sessionUser(supabase) : null;
      if (!supabase || !user) return setMine(readLocal());
      // "*" so this keeps working before the links/rate columns exist.
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<{ links?: string[] | null; rate?: string | null }>();
      setMine({ links: data?.links ?? [], rate: data?.rate ?? "" });
    })();
  }, []);

  async function save(patch: Partial<Mine>) {
    if (saving) return false;
    setSaving(true);
    try {
      return await write(patch);
    } finally {
      setSaving(false);
    }
  }

  async function write(patch: Partial<Mine>) {
    const next = { ...(mine ?? { links: [], rate: "" }), ...patch };
    const supabase = createClient();
    const user = supabase ? await sessionUser(supabase) : null;
    if (!supabase || !user) {
      localStorage.setItem(LOCAL, JSON.stringify({ ...readLocal(), ...patch }));
    } else {
      const fields: Record<string, unknown> = {};
      if (patch.links) fields.links = patch.links;
      if (patch.rate !== undefined) fields.rate = patch.rate.trim() || null;
      const { error } = await supabase.from("profiles").update(fields).eq("id", user.id);
      if (error) {
        toast("That didn't save. Try again.");
        return false;
      }
    }
    setMine(next);
    return true;
  }

  return { mine, save, saving };
}

/** "Your links": Instagram, Spotify, YouTube… shown as a row of marks on your profile. */
export function MyLinks() {
  const { mine, save, saving } = useMine();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!mine) return null;

  async function add() {
    const url = cleanLink(text);
    if (!url) return setError("That doesn't look like a link. Paste the address of your page.");
    if (mine!.links.includes(url)) return setError("That one's already on your profile.");
    setBusy(true);
    const ok = await save({ links: [...mine!.links, url].slice(0, LINKS_MAX) });
    setBusy(false);
    if (ok) {
      setText("");
      setError("");
      setAdding(false);
    }
  }

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-title3 font-semibold tracking-[-0.01em]">Your links</h2>
        <p className="text-footnote text-smoke">Where else people can hear and follow you.</p>
      </div>
      {mine.links.length > 0 && (
        <ul className="flex flex-col rounded-card-lg bg-stage border border-paper/8 overflow-hidden">
          {mine.links.map((url) => {
            const kind = linkKind(url);
            return (
              <li key={url} className="flex items-center gap-3 pl-4 pr-1.5 h-14 border-b border-paper/8 last:border-b-0">
                <LinkMark kind={kind} />
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-callout font-semibold truncate">{kind === "website" ? linkHost(url) : LINK_LABEL[kind]}</span>
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${kind === "website" ? linkHost(url) : LINK_LABEL[kind]}`}
                  disabled={saving}
                  onClick={() => save({ links: mine.links.filter((u) => u !== url) })}
                  className="press size-11 rounded-full flex items-center justify-center text-smoke hover:text-paper"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {adding ? (
        <form
          className="flex flex-col gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <input
            autoFocus
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Link to your page"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError("");
            }}
            placeholder="instagram.com/yourname"
            className="field h-[52px] px-4 text-body-lg"
          />
          {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
          <div className="flex gap-2.5">
            <Button type="button" variant="glass" size="md" className="!w-auto px-5" onClick={() => { setAdding(false); setText(""); setError(""); }}>
              Cancel
            </Button>
            <Button type="submit" size="md" className="!w-auto px-5" disabled={busy || saving || !text.trim()}>
              {busy ? "Saving…" : "Add link"}
            </Button>
          </div>
        </form>
      ) : (
        mine.links.length < LINKS_MAX && (
          <button type="button" onClick={() => setAdding(true)} className="press h-11 self-start px-4 rounded-full border border-paper/25 text-subhead inline-flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            Add a link
          </button>
        )
      )}
    </section>
  );
}

/** "Your rate": one short line like "From $150 a night", shown next to Open to. */
export function MyRate() {
  const { mine, save } = useMine();
  const [text, setText] = useState<string | null>(null);
  if (!mine) return null;
  const value = text ?? mine.rate;
  const dirty = value.trim() !== mine.rate.trim();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save({ rate: value.trim().slice(0, 40) })) setText(null);
      }}
    >
      <label htmlFor="my-rate" className="text-footnote font-semibold text-smoke">
        Your rate (optional)
      </label>
      <div className="flex gap-2.5">
        <input
          id="my-rate"
          value={value}
          maxLength={40}
          onChange={(e) => setText(e.target.value)}
          placeholder="From $150 a night"
          className="field h-[52px] px-4 text-body-lg flex-1 min-w-0"
        />
        {dirty && (
          <Button type="submit" size="md" className="!w-auto px-5 h-[52px]">
            Save
          </Button>
        )}
      </div>
    </form>
  );
}
