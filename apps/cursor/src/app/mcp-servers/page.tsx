import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { BrowsePluginsPage } from "@/components/plugins/browse-page";
import { getPluginsByComponentType } from "@/data/browse";
import { componentBrowseByType } from "@/lib/plugins/browse";

const ENTRY = componentBrowseByType("mcp_server")!;

export const metadata: Metadata = {
  title: ENTRY.title,
  description: ENTRY.description,
  alternates: { canonical: ENTRY.href },
  openGraph: {
    title: `${ENTRY.title} | Grok Build Directory`,
    description: ENTRY.description,
  },
  twitter: {
    title: `${ENTRY.title} | Grok Build Directory`,
    description: ENTRY.description,
  },
};

export default async function Page() {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const { items, total } = await getPluginsByComponentType(ENTRY.type);
  return (
    <BrowsePluginsPage
      title={ENTRY.title}
      description={ENTRY.description}
      path={ENTRY.href}
      activeHref={ENTRY.href}
      total={total}
      items={items}
    />
  );
}
