import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/site-config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: {
      userAgent: "*",
      // "/" must always be crawlable (Search Console reported the homepage
      // "Indexed, though blocked by robots.txt"); the longest-match rule wins,
      // so this Allow plus the Disallows below keeps the homepage open.
      allow: "/",
      disallow: ["/api/", "/checkout/", "/refund/"],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
