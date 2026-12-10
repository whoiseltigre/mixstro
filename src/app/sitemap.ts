import type { MetadataRoute } from "next";
import { AUTHORS, SITE_URL, authorPath, getAllPosts } from "@/lib/blog";
import { GENRE_PAGES } from "@/lib/band-names/genre-pages";

// Built once at deploy time, when the blog's Markdown files are on disk. It used to refresh
// hourly on Cloudflare, where those files don't exist, so every refresh dropped all the posts.
// Public music and band pages on app.mixstro.com have their own sitemap: /sitemap-profiles.xml.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  const newest = posts[0]?.updated ?? posts[0]?.date;
  return [
    { url: SITE_URL, priority: 1 },
    { url: `${SITE_URL}/band-name-generator`, changeFrequency: "weekly" as const, priority: 0.8 },
    ...GENRE_PAGES.map((g) => ({ url: `${SITE_URL}/band-name-generator/${g.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${SITE_URL}/blog`, lastModified: newest },
    ...posts.map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updated ?? p.date })),
    ...Object.values(AUTHORS).map((a) => ({ url: `${SITE_URL}${authorPath(a)}`, lastModified: newest })),
  ];
}
