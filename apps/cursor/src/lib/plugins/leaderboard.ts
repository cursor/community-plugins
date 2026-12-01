/**
 * Ranking for the homepage leaderboard. The server uses it to pick the rows
 * the page is sent with, and the browser uses it to rank the full list once
 * that has loaded, so both must agree. No React or browser APIs here.
 */

/** A plugin as the leaderboard needs it. Absent fields mean "no" or "none". */
export type LeaderboardItem = {
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  author?: string;
  verified?: true;
  official?: true;
  installCount: number;
  /** Installs in the last 30 days, when the snapshots have recorded any. */
  installs30d?: number;
  createdAt: string;
};

/** The whole list, with the time it was built: the reference for ranking it. */
export type LeaderboardSnapshot = {
  generatedAt: number;
  items: LeaderboardItem[];
};

export type LeaderboardSort = "trending" | "installs" | "recent";

export const LEADERBOARD_SORTS: readonly LeaderboardSort[] = [
  "trending",
  "installs",
  "recent",
];

/** Rows the homepage shows before it loads more, and per step after that. */
export const LEADERBOARD_CHUNK = 50;

const DAY_MS = 24 * 60 * 60 * 1000;

// Estimated 30-day install count for plugins where we don't yet have a
// real velocity signal. Assumes a uniform install rate over the
// plugin's lifetime — an imperfect proxy (real install curves spike
// at launch and taper), but defensible as an *estimate*.
//
// `now` is passed in (instead of calling Date.now()) so ranking stays
// deterministic: the page and the full list are both built inside a cache
// scope, and the browser must rank them the same way the server did.
function syntheticVelocity(item: LeaderboardItem, now: number): number {
  const lifetime = Math.max(0, item.installCount);
  if (lifetime === 0) return 0;
  const ageDays = Math.max(
    1,
    (now - new Date(item.createdAt).getTime()) / DAY_MS,
  );
  return Math.round(lifetime * Math.min(1, 30 / ageDays));
}

// Trending = installs in the last 30 days, real or estimated.
//   1. Real velocity wins always (bumped into a range no synthetic
//      value can reach via the 1e9 multiplier).
//   2. Synthetic velocity ranks the long tail so Trending stays
//      populated before snapshots accumulate. Lifetime breaks ties.
//
// Real velocity is sourced from the daily snapshot pipeline
// (`snapshot_plugin_installs()` scheduled via Supabase Cron / pg_cron,
// exposed by `plugin_install_velocity`). For plugins younger than the
// window, the SQL function returns their full install_count — every
// install they have happened inside the window by definition.
function trendingScore(item: LeaderboardItem, now: number): number {
  const realVelocity = Math.max(0, item.installs30d ?? 0);
  const lifetime = Math.max(0, item.installCount);
  if (realVelocity > 0) {
    return realVelocity * 1_000_000_000 + lifetime;
  }
  return syntheticVelocity(item, now) * 1_000 + lifetime;
}

export function metricFor(
  item: LeaderboardItem,
  sort: LeaderboardSort,
  now: number,
): number {
  switch (sort) {
    case "trending":
      return trendingScore(item, now);
    case "installs":
      return item.installCount;
    case "recent":
      return new Date(item.createdAt).getTime();
    default: {
      const unhandled: never = sort;
      return unhandled;
    }
  }
}

/**
 * Trending requires *some* signal: either real recent installs, or at least
 * a positive lifetime install count (so a per-month estimate can be made).
 * Plugins with zero installs ever are not "trending".
 */
export function hasTrendingSignal(item: LeaderboardItem): boolean {
  return (item.installs30d ?? 0) > 0 || item.installCount > 0;
}

/**
 * The first `count` rows of every tab, kept in the order of `items` so the
 * browser's (stable) sort breaks ties the way the server's did.
 */
export function pickInitialItems(
  items: LeaderboardItem[],
  now: number,
  count: number,
): LeaderboardItem[] {
  const keep = new Set<string>();
  for (const sort of LEADERBOARD_SORTS) {
    const candidates =
      sort === "trending" ? items.filter(hasTrendingSignal) : items;
    const ranked = [...candidates].sort(
      (a, b) => metricFor(b, sort, now) - metricFor(a, sort, now),
    );
    for (const item of ranked.slice(0, count)) keep.add(item.slug);
  }
  return items.filter((item) => keep.has(item.slug));
}
