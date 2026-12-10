# Mixstro: working notes for Claude

Read `README.md` for the product and setup, and `DESIGN.md` before any UI change. Deploy notes are in `docs/cloudflare.md`; current status is in `docs/handoff-status.md`.

Checks before calling work done: `npm test`, `npm run lint`, `npm run lint:design` (UI changes), `npm run build`, and `npm run test:db` when SQL or policies change.

Taylor can't review code himself. Explain every change in plain words, and never deploy (`cf:deploy`), submit app builds or change the production database without his yes.

## Working with Codex
Codex runs on Taylor's ChatGPT plan, so its work costs no Claude usage.
- **Hand to Codex** (`/codex:rescue`): writing tests, mechanical renames and edits, scripts in `scripts/`, clear-cut bug fixes with a known cause.
- **Keep with Claude:** product feel and design, matching logic, auth, messaging, privacy, database policies and migrations.
- **Before calling Codex's work done:** read the whole diff, run the checks above, and explain the change in plain words. Run `/codex:adversarial-review` on anything touching auth, messages or user data.

## Working efficiently (token budget)
- **Plan, delegate, review.** The main session plans and reviews. It hands lookups to the `scout` subagent (Haiku) and well-specified edits to the `builder` subagent (Sonnet) with a written plan. It then reviews every diff and runs the tests itself before calling work done. Matching, auth, messaging, privacy, database policies and migrations stay with the main session.
- **Codex** (if the codex plugin is set up): hand it tests, scripts and clear-cut bug fixes; review its diff the same way.
- Read only what you need: grep first, open files at line ranges, don't re-read files you just edited.
- Keep tool output short: `tail` logs, `--quiet` installs, and wait on CI with one `gh run watch <id> --exit-status`. Never poll in a loop.
- One task per thread. Put durable decisions in this file or `docs/`, not in long chat history.
