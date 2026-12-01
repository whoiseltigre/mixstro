export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Without Supabase env vars the app runs in demo mode: sign-in buttons skip
 * straight ahead and onboarding answers live only in localStorage.
 */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Production must never quietly become the demo: without its database settings it answers
 * "unavailable" instead (src/middleware.ts) and /api/health fails. Previews that are meant to
 * run as the demo set MIXSTRO_ALLOW_DEMO=1.
 */
export const demoAllowed = process.env.NODE_ENV !== "production" || process.env.MIXSTRO_ALLOW_DEMO === "1";
