import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_URL } from "@/lib/blog";
import { APP_ORIGIN } from "@/lib/public-profile";

/**
 * mixstro.com and app.mixstro.com are open to search engines, each with its own sitemap:
 * the site's pages on mixstro.com, public music and band pages on app.mixstro.com.
 * Staging and Amplify preview hosts are not.
 * On the app, only the public pages are worth crawling: music pages, band pages, sign-in.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim().toLowerCase();
  if (host === "mixstro.com") return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
  if (host === "app.mixstro.com") {
    return {
      rules: { userAgent: "*", allow: ["/$", "/@", "/p/", "/b/"], disallow: ["/api/", "/auth", "/join/", "/onboarding", "/discover", "/board", "/messages", "/me", "/m/", "/search", "/settings", "/connected"] },
      sitemap: `${APP_ORIGIN}/sitemap-profiles.xml`,
    };
  }
  return { rules: { userAgent: "*", disallow: "/" } };
}
