import type { MetadataRoute } from "next";

const BASE_URL = "https://grok-build.directory";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Account, submission, admin, auth and API routes have nothing to index.
      disallow: [
        "/admin/",
        "/api/",
        "/auth/",
        "/oauth/",
        "/login",
        "/plugins/new",
        "/mcp/new",
      ],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
