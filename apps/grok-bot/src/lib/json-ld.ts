import type { AppDetail } from "@/data/apps";
import type { DirectoryBot } from "@/data/bots";
import {
  appCategoryLabel,
  appCategorySlug,
  creditedPublisher,
} from "@/lib/app-categories";
import { categoryLabel } from "@/lib/categories";
import { creatorPath } from "@/lib/creator-handle";
import { siteUrl } from "@/lib/og";

const SITE_NAME = "Grok Bot Directory";

/**
 * Serializes JSON-LD safely for inline `<script>` elements by escaping `<`
 * so user-submitted text can never break out of the script tag.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function homeJsonLd(): Record<string, unknown> {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url: base,
        description:
          "Community bots and apps for Grok Bot. Find a bot for every job.",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${base}/?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        name: SITE_NAME,
        url: base,
        sameAs: ["https://github.com/cursor/community-plugins"],
      },
    ],
  };
}

export function botJsonLd(bot: DirectoryBot): Record<string, unknown> {
  const base = siteUrl();
  const url = `${base}/bots/${bot.slug}`;
  const catLabel = categoryLabel(bot.category);
  const catUrl = `${base}/categories/${bot.category}`;

  const app: Record<string, unknown> = {
    "@type": "SoftwareApplication",
    name: bot.name,
    description: bot.description,
    url,
    image: `${url}/opengraph-image`,
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: `${catLabel} Bot`,
    operatingSystem: "Cross-platform",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    datePublished: bot.reviewedAt ?? bot.submittedAt,
    author: {
      "@type": "Person",
      name: bot.creator.name,
      ...(bot.creator.profile
        ? { url: `${base}${creatorPath(bot.creator.profile)}` }
        : bot.creator.xHandle
          ? { url: `https://x.com/${bot.creator.xHandle}` }
          : {}),
    },
  };

  if (bot.installs >= 5) {
    app.interactionStatistic = {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/DownloadAction",
      userInteractionCount: bot.installs,
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      app,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Bots", item: base },
          { "@type": "ListItem", position: 2, name: catLabel, item: catUrl },
          { "@type": "ListItem", position: 3, name: bot.name, item: url },
        ],
      },
    ],
  };
}

export function appJsonLd(
  app: AppDetail,
  category: string | null,
): Record<string, unknown> {
  const base = siteUrl();
  const url = `${base}/apps/${app.slug}`;
  const publisher = creditedPublisher(app);
  const catLabel = category ? appCategoryLabel(category) : null;

  const entry: Record<string, unknown> = {
    "@type": "SoftwareApplication",
    name: app.name,
    description: app.description,
    url,
    image: app.logo?.startsWith("https://")
      ? app.logo
      : `${url}/opengraph-image`,
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: catLabel ? `${catLabel} App` : "Grok Bot App",
    operatingSystem: "Cross-platform",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    datePublished: app.createdAt,
  };

  if (app.repository) entry.codeRepository = app.repository;
  if (publisher) {
    entry.author = {
      "@type": "Organization",
      name: publisher,
      ...(app.publisherUrl ? { url: app.publisherUrl } : {}),
    };
  }
  if (app.installs >= 5) {
    entry.interactionStatistic = {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/DownloadAction",
      userInteractionCount: app.installs,
    };
  }

  const breadcrumbs: Record<string, unknown>[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Apps",
      item: `${base}/?tab=apps`,
    },
  ];
  if (category && catLabel) {
    breadcrumbs.push({
      "@type": "ListItem",
      position: 2,
      name: catLabel,
      item: `${base}/apps/categories/${appCategorySlug(category)}`,
    });
  }
  breadcrumbs.push({
    "@type": "ListItem",
    position: breadcrumbs.length + 1,
    name: app.name,
    item: url,
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      entry,
      { "@type": "BreadcrumbList", itemListElement: breadcrumbs },
    ],
  };
}

export function collectionJsonLd({
  name,
  description,
  path,
  parent,
  items,
}: {
  name: string;
  description: string;
  path: string;
  parent: { name: string; path: string };
  items: { name: string; path: string }[];
}): Record<string, unknown> {
  const base = siteUrl();
  const url = `${base}${path}`;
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
            url: `${base}${item.path}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: parent.name,
            item: `${base}${parent.path}`,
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
