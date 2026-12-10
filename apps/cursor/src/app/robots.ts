import type { MetadataRoute } from "next";

const BASE_URL = "https://grok-build.directory";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Admin, auth, OAuth, and API routes have nothing to index.
      // /login and /plugins/new stay crawlable so Google can see their
      // <meta name="robots" content="noindex"> tag and drop them from search.
      disallow: ["/admin/", "/api/", "/auth/", "/oauth/", "/mcp/new"],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
