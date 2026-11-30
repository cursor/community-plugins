import { cacheLife, cacheTag } from "next/cache";
import { getPluginInstallVelocity, getPluginListing } from "@/data/queries";
import type {
  LeaderboardItem,
  LeaderboardSnapshot,
} from "@/lib/plugins/leaderboard";

// A row shows one line of the description and search gives it little weight,
// so the list carries only its start (the Grok Bot Directory's app list does
// the same).
const MAX_DESCRIPTION = 200;

function clipDescription(text: string | null): string | undefined {
  const trimmed = text?.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= MAX_DESCRIPTION) return trimmed;
  return `${trimmed.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`;
}

function httpUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:" ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Every plugin the homepage leaderboard can show, trimmed to what a row
 * displays and search matches on. The page is sent with the first rows of
 * each tab; `/api/plugins/listing` serves the rest when it's asked for.
 *
 * Fields a plugin doesn't have are left out rather than sent as null or
 * false: with ten thousand plugins that is a large share of the response.
 */
export async function getLeaderboardSnapshot(): Promise<LeaderboardSnapshot> {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins");

  const [{ data: plugins }, { data: velocity }] = await Promise.all([
    getPluginListing(),
    getPluginInstallVelocity(30),
  ]);

  const items: LeaderboardItem[] = [];
  for (const plugin of plugins ?? []) {
    // Never on the public leaderboard, however many installs they have.
    if (
      plugin.permanently_blocked ||
      plugin.flag_severity === "high" ||
      plugin.scan_status === "flagged"
    ) {
      continue;
    }

    const item: LeaderboardItem = {
      name: plugin.name,
      slug: plugin.slug,
      installCount: plugin.install_count,
      createdAt: plugin.created_at,
    };
    const description = clipDescription(plugin.description);
    if (description) item.description = description;
    const logo = httpUrl(plugin.logo);
    if (logo) item.logo = logo;
    const author = plugin.author_name?.trim();
    if (author) item.author = author;
    if (plugin.verified) item.verified = true;
    if (plugin.marketplace_plugin_id) item.official = true;
    const installs30d = velocity?.get(plugin.id) ?? 0;
    if (installs30d > 0) item.installs30d = installs30d;
    items.push(item);
  }

  // Captured inside the cache scope so ranking is the same for everyone
  // reading this snapshot; it moves when the cache revalidates.
  return { generatedAt: Date.now(), items };
}
