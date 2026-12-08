import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { BrowsePluginsPage } from "@/components/plugins/browse-page";
import { getPluginsByCategory } from "@/data/browse";
import {
  CATEGORY_BROWSE_PAGES,
  categoryBrowseBySlug,
} from "@/lib/plugins/browse";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return CATEGORY_BROWSE_PAGES.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const entry = categoryBrowseBySlug((await params).slug);
  if (!entry) return { title: "Category Not Found" };

  return {
    title: entry.title,
    description: entry.description,
    alternates: { canonical: entry.href },
    openGraph: {
      title: `${entry.title} | Grok Build Directory`,
      description: entry.description,
    },
    twitter: {
      title: `${entry.title} | Grok Build Directory`,
      description: entry.description,
    },
  };
}

export default async function Page({ params }: { params: Params }) {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const entry = categoryBrowseBySlug((await params).slug);
  if (!entry) notFound();

  const { items, total } = await getPluginsByCategory(entry.id);
  return (
    <BrowsePluginsPage
      title={entry.title}
      description={entry.description}
      path={entry.href}
      activeHref={entry.href}
      total={total}
      items={items}
    />
  );
}
