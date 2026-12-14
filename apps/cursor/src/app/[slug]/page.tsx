import { notFound, redirect } from "next/navigation";
import { getRuleRedirectSlugs, getRuleRedirectTarget } from "@/data/queries";

type Params = Promise<{ slug: string }>;

// Removed top-level sections whose names also happen to match a rule component
// slug (e.g. a Rails `jobs.mdc` rule). They must 404 rather than redirecting
// to an unrelated plugin.
const REMOVED_ROOT_SLUGS = new Set(["jobs", "events", "board", "learn"]);

export async function generateStaticParams() {
  const { data } = await getRuleRedirectSlugs();
  const unique = [...new Set((data ?? []).map((row) => row.slug))].filter(
    (slug) => !REMOVED_ROOT_SLUGS.has(slug),
  );
  return unique.map((slug) => ({ slug }));
}

/**
 * Legacy rule URLs (`/{rule-slug}`) redirect to the plugin that now contains
 * the rule component. Rules predate plugins and live on as `rule`-type
 * plugin components.
 *
 * Each page resolves its own slug with a small per-slug cached query.
 * Don't share a fetch-the-whole-plugins-table cache entry here: thousands
 * of these pages prerender concurrently, and waiting on that slow fill
 * times out the build (`USE_CACHE_TIMEOUT`).
 */
export default async function Page({ params }: { params: Params }) {
  const { slug } = await params;

  if (REMOVED_ROOT_SLUGS.has(slug)) {
    notFound();
  }

  const { data: pluginSlug } = await getRuleRedirectTarget(slug);

  if (pluginSlug) {
    redirect(`/plugins/${pluginSlug}`);
  }

  notFound();
}
