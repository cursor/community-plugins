import type { AppCategoryId } from "@directories/plugins/apps";
import type { ComponentType } from "@directories/plugins/types";
import { cacheLife, cacheTag } from "next/cache";
import type { RelatedPlugin } from "@/data/related";
import { createClient } from "@/utils/supabase/admin-client";

const BROWSE_COLUMNS =
  "name, slug, description, logo, verified, marketplace_plugin_id, install_count, flag_severity";

type RawRow = {
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  verified: boolean;
  marketplace_plugin_id: string | null;
  install_count: number;
  flag_severity: string | null;
};

function httpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}

function normalizeRows(rows: RawRow[] | null): RelatedPlugin[] {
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

export type BrowseResult = {
  items: RelatedPlugin[];
  total: number;
};

const DEFAULT_LIMIT = 60;

/**
 * Top plugins containing a given component type (MCP servers, skills, rules,
 * agents, commands, hooks). Uses a single bounded query per type.
 */
export async function getPluginsByComponentType(
  type: ComponentType,
  limit = DEFAULT_LIMIT,
): Promise<BrowseResult> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const supabase = await createClient();
  const { data, count } = await supabase
    .from("plugins")
    .select(`${BROWSE_COLUMNS}, plugin_components!inner(type)`, {
      count: "exact",
    })
    .eq("active", true)
    .eq("permanently_blocked", false)
    .neq("scan_status", "flagged")
    .not("unavailable_in", "cs", "{cursor}")
    .eq("plugin_components.type", type)
    .order("install_count", { ascending: false })
    .limit(limit);

  const items = normalizeRows(data as RawRow[] | null);
  return {
    items,
    total: Math.max(count ?? 0, items.length),
  };
}

/**
 * Top plugins in a curated category (matching either marketplace_categories
 * or the scanner-assigned app_category). Single bounded query per category.
 */
export async function getPluginsByCategory(
  categoryId: AppCategoryId,
  limit = DEFAULT_LIMIT,
): Promise<BrowseResult> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const supabase = await createClient();
  const { data, count } = await supabase
    .from("plugins")
    .select(BROWSE_COLUMNS, { count: "exact" })
    .eq("active", true)
    .eq("permanently_blocked", false)
    .neq("scan_status", "flagged")
    .not("unavailable_in", "cs", "{cursor}")
    .or(
      `app_category.eq.${categoryId},marketplace_categories.cs.{${categoryId}}`,
    )
    .order("install_count", { ascending: false })
    .limit(limit);

  const items = normalizeRows(data as RawRow[] | null);
  return {
    items,
    total: Math.max(count ?? 0, items.length),
  };
}
