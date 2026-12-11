import type { NextConfig } from "next";
import { getAllPosts } from "./src/lib/blog";

/**
 * Old WordPress posts (2024) lived at mixstro.com/<slug>/. Ported posts list their old
 * paths in `old_urls` frontmatter; posts we dropped point at the closest new page.
 */
const DROPPED_POSTS: Record<string, string> = {
  "/10-best-music-collaborations-of-all-time": "/blog/best-songwriting-duos",
  "/best-selling-albums-of-all-time": "/blog",
  "/best-albums-of-the-1970s": "/blog",
  "/musicians-that-died-too-young": "/blog",
  "/when-the-call-of-the-rock-gods-ceases": "/blog",
  "/blogs": "/blog",
};

function blogRedirects() {
  const fromPosts = getAllPosts().flatMap((p) =>
    p.old_urls.map((from) => ({ source: from.replace(/\/$/, ""), destination: `/blog/${p.slug}` })),
  );
  const dropped = Object.entries(DROPPED_POSTS).map(([source, destination]) => ({ source, destination }));
  // Next first strips the trailing slash WordPress used, then these send the old path to its new home.
  return [...fromPosts, ...dropped].map((r) => ({ ...r, permanent: true }));
}

/** The commit being built: Cloudflare Workers Builds sets WORKERS_CI_COMMIT_SHA, Amplify AWS_COMMIT_ID, GitHub Actions GITHUB_SHA. Served at /api/health. */
const BUILD_SHA = process.env.WORKERS_CI_COMMIT_SHA || process.env.AWS_COMMIT_ID || process.env.GITHUB_SHA || "";

/** Supabase project host (profile photos live in its public storage buckets). */
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname || "*.supabase.co";
  } catch {
    return "*.supabase.co";
  }
})();

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_SHA: BUILD_SHA.slice(0, 40),
    NEXT_PUBLIC_BUILT_AT: new Date().toISOString(),
  },
  images: {
    // Profile photos come from Supabase Storage and Google sign-in avatars. Without these the
    // optimizer answers 400 and real people's photos show as blank circles.
    remotePatterns: [
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  experimental: {
    // Keep pages you just saw in the browser's router cache for 30s, so hopping back and forth
    // between tabs is instant. Any save (server action + revalidatePath) clears it right away.
    staleTimes: { dynamic: 30, static: 300 },
  },
  async redirects() {
    return [...blogRedirects(), { source: "/apps", destination: "/download", permanent: true }];
  },
  async headers() {
    return [
      {
        // Homepage assets live in a versioned folder (public/site/v1), so they can be cached forever.
        source: "/site/:version(v\\d+)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // The service worker must always be fresh, so fixes reach installed apps right away.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/site/index.html",
        headers: [{ key: "Cache-Control", value: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" }],
      },
    ];
  },
  // Fonts and the logo for the share cards, read from disk at request time.
  outputFileTracingIncludes: {
    "/p/[username]/og": ["./src/assets/og/**"],
    "/p/[username]/story": ["./src/assets/og/**"],
  },
};

export default nextConfig;
