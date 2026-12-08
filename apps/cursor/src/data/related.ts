import {
  APP_CATEGORIES,
  type AppCategoryId,
  appCategories,
} from "@directories/plugins/apps";
import {
  COMPONENT_TYPE_LABELS_PLURAL,
  type ComponentType,
  type PluginRow,
} from "@directories/plugins/types";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@/utils/supabase/admin-client";

export type RelatedPlugin = {
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  verified: boolean;
  official: boolean;
  installCount: number;
};

type RawRelated = {
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  verified: boolean;
  marketplace_plugin_id: string | null;
  install_count: number;
  flag_severity: string | null;
};

const RELATED_COLUMNS =
  "name, slug, description, logo, verified, marketplace_plugin_id, install_count, flag_severity";

const CATEGORY_LABELS = new Map<string, string>(
  APP_CATEGORIES.map((c) => [c.id, c.label]),
);

const GENERIC_AUTHORS = new Set([
  "grok build directory",
  "cursor directory",
  "cursor",
  "community",
  "unknown",
]);

function httpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}

function toRelated(rows: RawRelated[] | null): RelatedPlugin[] {
  const seen = new Set<string>();
  const out: RelatedPlugin[] = [];
  for (const row of rows ?? []) {
    if (row.flag_severity === "high" || seen.has(row.slug)) continue;
    seen.add(row.slug);
    out.push({
      name: row.name,
      slug: row.slug,
      description: row.description,
      logo: httpUrl(row.logo),
      verified: row.verified,
      official: Boolean(row.marketplace_plugin_id),
      installCount: row.install_count,
    });
  }
  return out;
}

/**
 * Top plugins in a curated category, shared across every plugin detail page
 * in that category (at most 15 cache entries across the whole site).
 */
async function getTopPluginsForCategory(
  category: AppCategoryId,
): Promise<RelatedPlugin[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const supabase = await createClient();
  const { data } = await supabase
    .from("plugins")
    .select(RELATED_COLUMNS)
    .eq("active", true)
    .eq("permanently_blocked", false)
    .neq("scan_status", "flagged")
    .not("unavailable_in", "cs", "{cursor}")
    .or(`app_category.eq.${category},marketplace_categories.cs.{${category}}`)
    .order("install_count", { ascending: false })
    .limit(12);

  return toRelated(data as RawRelated[] | null);
}

/**
 * Top plugins containing a component type, shared across every plugin page
 * that falls back to component type (at most 7 cache entries).
 */
async function getTopPluginsForComponentType(
  type: ComponentType,
): Promise<RelatedPlugin[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const supabase = await createClient();
  const { data } = await supabase
    .from("plugins")
    .select(`${RELATED_COLUMNS}, plugin_components!inner(type)`)
    .eq("active", true)
    .eq("permanently_blocked", false)
    .neq("scan_status", "flagged")
    .not("unavailable_in", "cs", "{cursor}")
    .eq("plugin_components.type", type)
    .order("install_count", { ascending: false })
    .limit(12);

  return toRelated(data as RawRelated[] | null);
}

/**
 * Other active plugins by the same author, cached per author name so prolific
 * authors share one small query across all their plugin pages.
 */
async function getPluginsByAuthor(
  authorName: string,
): Promise<RelatedPlugin[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const supabase = await createClient();
  const { data } = await supabase
    .from("plugins")
    .select(RELATED_COLUMNS)
    .eq("active", true)
    .eq("permanently_blocked", false)
    .neq("scan_status", "flagged")
    .not("unavailable_in", "cs", "{cursor}")
    .eq("author_name", authorName)
    .order("install_count", { ascending: false })
    .limit(7);

  return toRelated(data as RawRelated[] | null);
}

export type RelatedPluginsBundle = {
  related: {
    heading: string;
    items: RelatedPlugin[];
    /** Set when this came from a known category, for links/breadcrumbs. */
    categoryId: AppCategoryId | null;
    categoryLabel: string | null;
    componentType: ComponentType | null;
  } | null;
  byAuthor: {
    authorName: string;
    items: RelatedPlugin[];
  } | null;
};

const MAX_RELATED = 6;
const MAX_BY_AUTHOR = 4;

/**
 * Related plugins and "More by this author" for a plugin detail page.
 * Built from a small fixed set of shared cached buckets so prerendering
 * thousands of plugin pages stays fast.
 */
export async function getRelatedPluginsForDetail(
  plugin: PluginRow,
): Promise<RelatedPluginsBundle> {
  const categories = appCategories(
    plugin.marketplace_categories ?? null,
    plugin.app_category ?? null,
  );
  const primaryCategory = categories.find((c): c is AppCategoryId =>
    CATEGORY_LABELS.has(c),
  );
  const primaryType = plugin.plugin_components?.[0]?.type ?? null;
  const author = plugin.author_name?.trim() || null;
  const fetchAuthor =
    author && !GENERIC_AUTHORS.has(author.toLowerCase()) ? author : null;

  const [categoryItems, typeItems, authorItems] = await Promise.all([
    primaryCategory ? getTopPluginsForCategory(primaryCategory) : null,
    !primaryCategory && primaryType
      ? getTopPluginsForComponentType(primaryType)
      : null,
    fetchAuthor ? getPluginsByAuthor(fetchAuthor) : null,
  ]);

  const byAuthorFiltered = (authorItems ?? [])
    .filter((p) => p.slug !== plugin.slug)
    .slice(0, MAX_BY_AUTHOR);
  const authorSlugs = new Set(byAuthorFiltered.map((p) => p.slug));

  let related: RelatedPluginsBundle["related"] = null;
  if (primaryCategory && categoryItems) {
    const filtered = categoryItems
      .filter((p) => p.slug !== plugin.slug && !authorSlugs.has(p.slug))
      .slice(0, MAX_RELATED);
    const label = CATEGORY_LABELS.get(primaryCategory) ?? null;
    if (filtered.length > 0 && label) {
      related = {
        heading: `More in ${label}`,
        items: filtered,
        categoryId: primaryCategory,
        categoryLabel: label,
        componentType: null,
      };
    }
  } else if (primaryType && typeItems) {
    const filtered = typeItems
      .filter((p) => p.slug !== plugin.slug && !authorSlugs.has(p.slug))
      .slice(0, MAX_RELATED);
    if (filtered.length > 0) {
      related = {
        heading: `More ${COMPONENT_TYPE_LABELS_PLURAL[primaryType]}`,
        items: filtered,
        categoryId: null,
        categoryLabel: null,
        componentType: primaryType,
      };
    }
  }

  return {
    related,
    byAuthor:
      fetchAuthor && byAuthorFiltered.length > 0
        ? { authorName: fetchAuthor, items: byAuthorFiltered }
        : null,
  };
}
