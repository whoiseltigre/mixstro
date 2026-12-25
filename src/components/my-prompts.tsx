"use client";

import { useEffect, useState } from "react";
import { Button, PencilIcon } from "@/components/ui";
import { createClient, sessionUser } from "@/lib/supabase/client";
import { toast } from "@/components/toast";
import { ANSWER_MAX, MAX_PROMPTS, PROMPT_QUESTIONS, cleanPrompts, type Prompt } from "@/lib/prompts";

const LOCAL = "mixstro:prompts";

/**
 * Prompts on your own profile: up to three short answers, edited in place like "About you".
 * Pick a question, write a line, and it shows on your profile, your Today card and your public
 * page. Other musicians can Connect on one answer.
 */
export function MyPrompts({ onlyIfAny }: { /** Show nothing until there is a saved answer (the builder-first profile). */ onlyIfAny?: boolean } = {}) {
  const [prompts, setPrompts] = useState<Prompt[] | null>(null);
  /** The answer being edited: its index, or "new". */
  const [editing, setEditing] = useState<number | "new" | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const user = supabase ? await sessionUser(supabase) : null;
      if (!supabase || !user) {
        try {
          return setPrompts(cleanPrompts(JSON.parse(localStorage.getItem(LOCAL) ?? "[]")));
        } catch {
          return setPrompts([]);
        }
      }
      const { data } = await supabase.from("profiles").select("prompts").eq("id", user.id).maybeSingle<{ prompts: unknown }>();
      setPrompts(cleanPrompts(data?.prompts));
    })();
  }, []);

  async function save(next: Prompt[]) {
    const clean = cleanPrompts(next);
    const supabase = createClient();
    const user = supabase ? await sessionUser(supabase) : null;
    if (!supabase || !user) localStorage.setItem(LOCAL, JSON.stringify(clean));
    else {
      const { error } = await supabase.from("profiles").update({ prompts: clean }).eq("id", user.id);
      if (error) {
        toast("That didn't save. Try again.");
        return false;
      }
    }
    setPrompts(clean);
    setEditing(null);
    return true;
  }

  if (prompts === null || (onlyIfAny && !prompts.length)) return null;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="my-prompts">
      <div className="flex items-baseline justify-between">
        <h2 id="my-prompts" className="text-title3 font-semibold tracking-[-0.01em]">
          In your own words
        </h2>
        <span className="text-footnote text-smoke tabular-nums">
          {prompts.length}/{MAX_PROMPTS}
        </span>
      </div>

      {prompts.map((p, i) =>
        editing === i ? (
          <PromptEditor
            key={p.q}
            initial={p}
            taken={prompts.filter((_, j) => j !== i).map((o) => o.q)}
            onCancel={() => setEditing(null)}
            onSave={(np) => save(prompts.map((o, j) => (j === i ? np : o)))}
            onRemove={() => save(prompts.filter((_, j) => j !== i))}
          />
        ) : (
          <button
            key={p.q}
            type="button"
            onClick={() => setEditing(i)}
            aria-label={`Edit your answer to "${p.q}"`}
            className="press-card group text-left rounded-card bg-stage border border-paper/8 p-5 pr-14 relative flex flex-col gap-1.5 transition hover:border-paper/30"
          >
            <span className="text-footnote font-semibold text-smoke">{p.q}</span>
            <span className="text-title3 font-semibold leading-[1.3] tracking-[-0.01em] text-pretty">{p.a}</span>
            <span className="absolute right-4 top-4 text-smoke group-hover:text-paper">
              <PencilIcon size={15} />
            </span>
          </button>
        ),
      )}

      {editing === "new" ? (
        <PromptEditor taken={prompts.map((o) => o.q)} onCancel={() => setEditing(null)} onSave={(np) => save([...prompts, np])} />
      ) : (
        prompts.length < MAX_PROMPTS &&
        editing === null && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="press-card text-left rounded-card-lg border border-dashed border-paper/20 px-4 py-3.5 flex flex-col gap-0.5 hover:bg-paper/5"
          >
            <span className="text-callout font-semibold">{prompts.length ? "Add another prompt" : "Answer a prompt"}</span>
            <span className="text-footnote text-smoke text-pretty">
              {prompts.length ? "Up to three. Musicians can Connect on any one of them." : "\u201cThe song I could play forever\u2026\u201d One line that shows who you are. Musicians can Connect on it."}
            </span>
          </button>
        )
      )}
    </section>
  );
}

function PromptEditor({
  initial,
  taken,
  onCancel,
  onSave,
  onRemove,
}: {
  initial?: Prompt;
  taken: string[];
  onCancel: () => void;
  onSave: (p: Prompt) => Promise<boolean>;
  onRemove?: () => Promise<boolean>;
}) {
  const choices = PROMPT_QUESTIONS.filter((q) => !taken.includes(q));
  const [q, setQ] = useState(initial?.q ?? choices[0] ?? "");
  const [a, setA] = useState(initial?.a ?? "");
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };

  return (
    <form
      className="rounded-card bg-stage border border-paper/12 p-4 flex flex-col gap-3 overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        if (q && a.trim()) void run(() => onSave({ q, a: a.trim() }));
      }}
    >
      <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
        <legend className="text-footnote font-semibold text-smoke pb-2">Pick a prompt</legend>
        {/* One row that scrolls sideways, so twelve questions don't turn into a form. */}
        <div className="hscroll flex gap-2 -mx-4 px-4">
          {choices.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === q}
              onClick={() => setQ(c)}
              className={`shrink-0 whitespace-nowrap h-11 px-3.5 rounded-full text-subhead border transition ${c === q ? "bg-paper text-ink border-paper font-semibold" : "border-paper/20 hover:bg-paper/10"}`}
            >
              {c}
            </button>
          ))}
        </div>
      </fieldset>
      <label htmlFor="prompt-answer" className="sr-only">
        {q}
      </label>
      <textarea
        id="prompt-answer"
        value={a}
        maxLength={ANSWER_MAX}
        rows={2}
        onChange={(e) => setA(e.target.value)}
        placeholder="Keep it short and true to you."
        className="field field-inset px-4 py-3 text-body leading-[1.45] resize-none"
      />
      <div className="flex items-center gap-2.5">
        <span className="text-caption text-smoke tabular-nums flex-1">
          {a.length}/{ANSWER_MAX}
        </span>
        {onRemove && (
          <Button type="button" variant="glass" size="md" className="!w-auto px-4" disabled={busy} onClick={() => void run(onRemove)}>
            Remove
          </Button>
        )}
        <Button type="button" variant="glass" size="md" className="!w-auto px-4" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="md" className="!w-auto px-5" disabled={busy || !q || !a.trim()}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
