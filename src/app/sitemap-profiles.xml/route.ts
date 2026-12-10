import { createClient } from "@supabase/supabase-js";
import { APP_ORIGIN } from "@/lib/public-profile";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";

// Public music pages (app.mixstro.com/@name) and band pages, from public.sitemap_entries().
// Kept apart from mixstro.com's sitemap so each host lists only its own pages, and refreshed
// at most once an hour so new public pages show up without a deploy.
export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  let entries: { kind: "profile" | "band"; key: string }[] = [];
  if (isSupabaseConfigured) {
    const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc("sitemap_entries");
    if (!error && data) entries = data as typeof entries;
  }
  const urls = entries.map((e) =>
    e.kind === "profile"
      ? `<url><loc>${esc(`${APP_ORIGIN}/@${e.key}`)}</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>`
      : `<url><loc>${esc(`${APP_ORIGIN}/b/${e.key}`)}</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>`,
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
