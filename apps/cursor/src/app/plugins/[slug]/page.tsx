import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PluginDetailView } from "@/components/plugins/plugin-detail";
import { RelatedPluginsSection } from "@/components/plugins/related-plugins";
import { getPluginBySlug, getPluginListing } from "@/data/queries";
import { getRelatedPluginsForDetail } from "@/data/related";
import { pluginJsonLd, serializeJsonLd } from "@/lib/json-ld";
import {
  categoryBrowseById,
  componentBrowseByType,
} from "@/lib/plugins/browse";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;

  const { data: plugin } = await getPluginBySlug(slug);
  if (plugin?.unavailable_in?.includes("cursor")) {
    return { title: "Plugin Not Found" };
  }
  if (plugin?.active) {
    const title = `${plugin.name} | Grok Build Directory`;
    const description = plugin.description ?? undefined;
    return {
      // The root layout's title template adds the site name.
      title: plugin.name,
      description,
      alternates: {
        canonical: `/plugins/${plugin.slug}`,
      },
      openGraph: {
        title,
        description,
      },
      twitter: {
        title,
        description,
      },
    };
  }

  if (plugin && !plugin.active) {
    return {
      title: plugin.name,
      robots: { index: false },
    };
  }

  return { title: "Plugin Not Found" };
}

export async function generateStaticParams() {
  const { data: plugins } = await getPluginListing();
  return (plugins ?? []).map((p) => ({ slug: p.slug }));
}

export default async function Page({ params }: { params: Params }) {
  const { slug } = await params;

  const { data: plugin } = await getPluginBySlug(slug);
  if (!plugin || plugin.unavailable_in?.includes("cursor")) notFound();

  const discovery = plugin.active
    ? await getRelatedPluginsForDetail(plugin)
    : null;

  const relatedLink = discovery?.related?.categoryId
    ? categoryBrowseById(discovery.related.categoryId)
    : discovery?.related?.componentType
      ? componentBrowseByType(discovery.related.componentType)
      : null;

  return (
    <>
      {plugin.active ? (
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: serialized with < escaped
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              pluginJsonLd(
                plugin,
                relatedLink
                  ? { label: relatedLink.label, href: relatedLink.href }
                  : null,
              ),
            ),
          }}
        />
      ) : null}
      <PluginDetailView
        plugin={plugin}
        footer={
          discovery ? (
            <>
              {discovery.byAuthor ? (
                <RelatedPluginsSection
                  heading={`More by ${discovery.byAuthor.authorName}`}
                  viewAllHref={`/?q=${encodeURIComponent(discovery.byAuthor.authorName)}`}
                  items={discovery.byAuthor.items}
                />
              ) : null}
              {discovery.related ? (
                <RelatedPluginsSection
                  heading={discovery.related.heading}
                  viewAllHref={relatedLink?.href}
                  items={discovery.related.items}
                />
              ) : null}
            </>
          ) : null
        }
      />
    </>
  );
}
