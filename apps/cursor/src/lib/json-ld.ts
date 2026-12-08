import {
  COMPONENT_TYPE_LABELS_PLURAL,
  type PluginRow,
} from "@directories/plugins/types";

export const SITE_URL = "https://grok-build.directory";
const SITE_NAME = "Grok Build Directory";

/**
 * Serializes a JSON-LD object safely for inline `<script>` tags by escaping
 * `<` so user-submitted strings can never close the script element.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function homeJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url: SITE_URL,
        description:
          "Discover plugins, MCP servers, skills, rules, and agents for Grok Build.",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        name: SITE_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/logo-lockup.svg`,
        sameAs: [
          "https://x.com/build",
          "https://github.com/cursor/community-plugins",
        ],
      },
    ],
  };
}

export function pluginJsonLd(
  plugin: PluginRow,
  category?: { label: string; href: string } | null,
): Record<string, unknown> {
  const url = `${SITE_URL}/plugins/${plugin.slug}`;
  const types = [
    ...new Set((plugin.plugin_components ?? []).map((c) => c.type)),
  ];
  const subCategories = types.map((t) => COMPONENT_TYPE_LABELS_PLURAL[t]);

  const app: Record<string, unknown> = {
    "@type": "SoftwareApplication",
    name: plugin.name,
    url,
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: subCategories.join(", ") || "Grok Build Plugin",
    operatingSystem: "Cross-platform",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    datePublished: plugin.created_at,
    dateModified: plugin.updated_at,
  };

  if (plugin.description) app.description = plugin.description;
  if (plugin.logo?.startsWith("http")) app.image = plugin.logo;
  if (plugin.keywords.length > 0) app.keywords = plugin.keywords.join(", ");
  if (plugin.repository) app.codeRepository = plugin.repository;
  if (plugin.author_name) {
    app.author = {
      "@type": "Person",
      name: plugin.author_name,
      ...(plugin.author_url ? { url: plugin.author_url } : {}),
    };
  }
  if (plugin.install_count > 0) {
    app.interactionStatistic = {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/DownloadAction",
      userInteractionCount: plugin.install_count,
    };
  }

  const breadcrumbs: Record<string, unknown>[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Plugins",
      item: SITE_URL,
    },
  ];
  if (category) {
    breadcrumbs.push({
      "@type": "ListItem",
      position: 2,
      name: category.label,
      item: `${SITE_URL}${category.href}`,
    });
  }
  breadcrumbs.push({
    "@type": "ListItem",
    position: breadcrumbs.length + 1,
    name: plugin.name,
    item: url,
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      app,
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs,
      },
    ],
  };
}

export function collectionJsonLd({
  name,
  description,
  path,
  items,
}: {
  name: string;
  description: string;
  path: string;
  items: { name: string; slug: string }[];
}): Record<string, unknown> {
  const url = `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name,
        description,
        url,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((item, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: item.name,
            url: `${SITE_URL}/plugins/${item.slug}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Plugins",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name,
            item: url,
          },
        ],
      },
    ],
  };
}
