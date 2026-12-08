import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { getCompanies, getPluginListing } from "@/data/queries";
import {
  CATEGORY_BROWSE_PAGES,
  COMPONENT_BROWSE_PAGES,
} from "@/lib/plugins/browse";

const BASE_URL = "https://grok-build.directory";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins", "companies");

  const routes: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/learn`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/members`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/members/ambassadors`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/members/companies`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...COMPONENT_BROWSE_PAGES.map((entry) => ({
      url: `${BASE_URL}${entry.href}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...CATEGORY_BROWSE_PAGES.map((entry) => ({
      url: `${BASE_URL}${entry.href}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.85,
    })),
  ];

  const { data: plugins } = await getPluginListing();
  if (plugins) {
    for (const plugin of plugins) {
      routes.push({
        url: `${BASE_URL}/plugins/${plugin.slug}`,
        lastModified: new Date(plugin.updated_at),
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  const { data: companyData } = await getCompanies();
  if (companyData) {
    for (const company of companyData) {
      routes.push({
        url: `${BASE_URL}/c/${company.slug}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.5,
      });
    }
  }

  return routes;
}
