# Working on Mixstro

Mixstro is a phone-first app for musicians (web app at app.mixstro.com, wrapped as the iPhone and
Android apps in `mobile/`). Read `README.md` for the layout, `DESIGN.md` for the design system and
`docs/cloudflare.md` for hosting. This file is the short list of how work gets done here.

The owner is a founder, not a developer. Explain results in plain language, without jargon.

## Standing rules

- **Merge and deploy to staging without asking.** When a change is ready and CI is green, merge it
  to `main`. That deploys staging.mixstro.com automatically.
- **Check before production.** Never release to production (app.mixstro.com, mixstro.com, and so
  the iPhone and Android apps) without the owner's OK for that release.
- **Done means live and checked on a phone.** A change is not done when the code is written or the
  PR is open. It is done when it is on staging (or production, once approved) and you have looked
  at it on a phone-sized screen and seen it work. Show screenshots of anything visual.
- **Keep changes to what was asked.** No drive-by refactors, renames, new features or restyles.
  If you spot something else worth fixing, mention it instead of doing it.

## Deploying

| Where | Git branch | Address | How it updates |
| --- | --- | --- | --- |
| Staging | `main` | staging.mixstro.com | Every merge to `main` builds and deploys on its own |
| Production | `production` | app.mixstro.com, mixstro.com, www | Only when the owner says release |

1. Work on one branch per task, made from `main`. Open a PR into `main`.
2. CI (`.github/workflows/ci.yml`) must pass: types, lint, design tokens, tests, migration names,
   database tests, secrets scan, build. Run the same checks locally before pushing.
3. Merge to `main`. Cloudflare Workers Builds deploys staging in a few minutes.
4. Check the change on staging on a phone-sized screen.
5. Release, only after the owner's OK: merge `main` into `production` and push. Cloudflare deploys
   the live site, and the apps pick it up at once because they load the live site. Then check
   it on production the same way.

Only changes inside `mobile/` (new plugins, icons, permissions) need a new App Store and Google Play
build. Everything else reaches the apps with the web release.

### Database changes

- Add a new file in `supabase/migrations/` named `<14-digit timestamp>_<name>.sql`. Never edit a
  migration that already exists.
- Production SQL is run by the owner in the Supabase dashboard, not by a deploy. Give them the
  exact SQL to paste, and confirm afterwards that it actually applied.
- Code that needs new SQL must not reach production before that SQL has run.

## Design taste

Beautiful and functional. Sleek, calm and Apple-native, never cluttered or form-like.

- Use the tokens and components from `DESIGN.md` (`src/styles/tokens.css`, `src/components/ui.tsx`).
  `npm run lint:design` fails on raw colors, sizes and curves.
- Palette "House Lights": dark warm neutrals, one Tungsten accent used only for its three jobs,
  a colored gel per area. The logo is never yellow.
- Phone first: tap targets at least 44px, no swiping, smooth motion, nothing that shifts as it loads.
- Feels brand new. Don't copy other musician apps. When working on UI, compare against real
  screenshots of the apps you're measuring against, not memory.
- Never say "matches" or make it feel like a dating app.

## Safety

- This repo is public. Never commit secrets, keys, real member data or screenshots of real members.
- Secrets live in Cloudflare (worker settings) and Supabase, typed in by the owner.
