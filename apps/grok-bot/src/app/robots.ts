import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/og";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Admin, auth and API routes stay blocked. /login, /submit and /my-bots
      // stay crawlable so Google can see their noindex directive and drop them.
      disallow: ["/admin", "/auth/", "/api/"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
