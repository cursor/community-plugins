"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { OfficialBadge } from "@/components/plugins/official-badge";
import { PluginIconFallback } from "@/components/plugins/plugin-icon";
import { VerifiedBadge } from "@/components/plugins/verified-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  hasTrendingSignal,
  LEADERBOARD_CHUNK,
  type LeaderboardItem,
  type LeaderboardSort,
  metricFor,
} from "@/lib/plugins/leaderboard";
import { cn, formatCount } from "@/lib/utils";

/**
 * Whether there are rows beyond the ones this component was given: the
 * homepage is sent with the first rows of each tab and loads the rest when
 * they are scrolled to.
 */
export type MoreRows = "none" | "available" | "loading" | "failed";

const TABS: { id: LeaderboardSort; label: string }[] = [
  { id: "trending", label: "Trending" },
  { id: "installs", label: "Top" },
  { id: "recent", label: "New" },
];

const isSvgLogo = (url: string) => url.endsWith(".svg");

function formatRelativeDate(iso: string, now: number): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, now - then);
  const day = 24 * 60 * 60 * 1000;
  const days = Math.floor(diff / day);
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

/** What the figure at the end of a row is. */
type RowFigure = "installs30d" | "installs" | "added";

const FIGURE_HEADING: Record<RowFigure, string> = {
  installs30d: "Installs in the last 30 days",
  installs: "All-time installs",
  added: "Added",
};

/**
 * Each tab shows the figure it ranks by, so Trending shows installs in the
 * last 30 days. Two cases keep all-time installs there instead:
 *
 * - Search results. Someone looking for a plugin wants to know how widely it
 *   is used, and a plugin with thousands of installs but none this month
 *   would read "0".
 * - No row has a 30-day count, because the query behind them failed. Then
 *   Trending ranks by an estimate from all-time installs, and every row
 *   would read "0".
 */
function rowFigureFor(
  sort: LeaderboardSort,
  {
    searching,
    has30DayCounts,
  }: { searching: boolean; has30DayCounts: boolean },
): RowFigure {
  switch (sort) {
    case "trending":
      return !searching && has30DayCounts ? "installs30d" : "installs";
    case "installs":
      return "installs";
    case "recent":
      return "added";
    default: {
      const unhandled: never = sort;
      return unhandled;
    }
  }
}

function figureText(
  item: LeaderboardItem,
  figure: RowFigure,
  now: number,
): string {
  switch (figure) {
    case "installs30d":
      return formatCount(item.installs30d ?? 0);
    case "installs":
      return formatCount(item.installCount);
    case "added":
      return formatRelativeDate(item.createdAt, now);
    default: {
      const unhandled: never = figure;
      return unhandled;
    }
  }
}

type Row =
  | { kind: "item"; rank: number; item: LeaderboardItem }
  | {
      kind: "more";
      author: string;
      count: number;
      totalMetric: number;
      sort: LeaderboardSort;
    };

// While searching, a plugin whose name or slug exactly matches the query
// is pinned to the top regardless of the tab metric — searching "vercel"
// should always surface the Vercel plugin first, even on Trending where
// fuzzier matches may have higher recent install velocity.
function isExactMatch(item: LeaderboardItem, query: string): boolean {
  if (!query) return false;
  return (
    item.name.trim().toLowerCase() === query ||
    item.slug.toLowerCase() === query
  );
}

function buildRows(
  items: LeaderboardItem[],
  sort: LeaderboardSort,
  groupByAuthor: boolean,
  now: number,
  searchQuery: string,
): Row[] {
  const query = searchQuery.trim().toLowerCase();
  // Plugins with no installs ever are not "trending" — unless they exactly
  // match an active search, in which case hiding them would be more
  // confusing.
  const candidates =
    sort === "trending"
      ? items.filter((i) => hasTrendingSignal(i) || isExactMatch(i, query))
      : items;
  const sorted = [...candidates].sort((a, b) => {
    const exactDiff =
      Number(isExactMatch(b, query)) - Number(isExactMatch(a, query));
    if (exactDiff !== 0) return exactDiff;
    return metricFor(b, sort, now) - metricFor(a, sort, now);
  });

  if (!groupByAuthor) {
    return sorted.map((item, i) => ({ kind: "item", rank: i + 1, item }));
  }

  const totalsPerAuthor = new Map<string, number>();
  const countPerAuthor = new Map<string, number>();
  for (const it of sorted) {
    if (!it.author) continue;
    totalsPerAuthor.set(
      it.author,
      (totalsPerAuthor.get(it.author) ?? 0) + metricFor(it, sort, now),
    );
    countPerAuthor.set(it.author, (countPerAuthor.get(it.author) ?? 0) + 1);
  }

  const seen = new Set<string>();
  const rows: Row[] = [];
  let rank = 0;

  for (const item of sorted) {
    rank += 1;
    const author = item.author?.trim() || null;
    if (author && seen.has(author)) {
      // collapsed into the "+X more" entry shown earlier; rank still
      // advances so the next visible item reflects its true position
      continue;
    }
    rows.push({ kind: "item", rank, item });
    if (author) {
      seen.add(author);
      const total = countPerAuthor.get(author) ?? 1;
      if (total > 1) {
        rows.push({
          kind: "more",
          author,
          count: total - 1,
          totalMetric: totalsPerAuthor.get(author) ?? 0,
          sort,
        });
      }
    }
  }

  return rows;
}

function PluginLogo({ item }: { item: LeaderboardItem }) {
  if (item.logo) {
    return (
      <Avatar className="size-9 shrink-0 rounded-[10px] border border-border bg-card">
        <AvatarImage
          src={item.logo}
          alt={item.name}
          className={cn("object-cover", isSvgLogo(item.logo) && "invert")}
        />
        <AvatarFallback className="rounded-[10px] bg-transparent text-xs text-foreground">
          {item.name.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
    );
  }
  return <PluginIconFallback size={36} />;
}

const rowClass =
  "-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent";

function ItemRow({
  rank,
  item,
  display,
}: {
  rank: number;
  item: LeaderboardItem;
  display: string;
}) {
  return (
    <Link href={`/plugins/${item.slug}`} className={rowClass}>
      <span className="w-6 shrink-0 text-right text-xs tabular-nums text-text-tertiary">
        {rank}
      </span>

      <PluginLogo item={item} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-foreground">
            {item.name}
          </span>
          {item.verified ? <VerifiedBadge size="sm" /> : null}
          {item.official ? <OfficialBadge size="sm" /> : null}
        </div>
        {item.description ? (
          <p className="truncate text-[13px] text-muted-foreground">
            {item.description}
          </p>
        ) : null}
      </div>

      <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
        {display}
      </span>
    </Link>
  );
}

function MoreRow({
  author,
  count,
  totalMetric,
  sort,
}: {
  author: string;
  count: number;
  totalMetric: number;
  sort: LeaderboardSort;
}) {
  const href = `/?q=${encodeURIComponent(author)}`;
  return (
    <Link
      href={href}
      className={cn(rowClass, "py-2 text-xs text-muted-foreground")}
    >
      <span className="w-6 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        +{count} more from <span className="text-foreground">{author}</span>
      </span>
      {sort === "recent" ? null : (
        <span className="shrink-0 text-right tabular-nums">
          {formatCount(totalMetric)} total
        </span>
      )}
    </Link>
  );
}

/** The Trending / Top / New switch, as pills. */
export function LeaderboardTabs({
  sort,
  onChange,
}: {
  sort: LeaderboardSort;
  onChange: (sort: LeaderboardSort) => void;
}) {
  return (
    <fieldset aria-label="Sort plugins" className="flex min-w-0 gap-1">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={sort === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors",
            sort === tab.id
              ? "bg-secondary text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </button>
      ))}
    </fieldset>
  );
}

export function PluginLeaderboard({
  items,
  now,
  sort,
  groupByAuthor = false,
  maxItems = Number.POSITIVE_INFINITY,
  chunkSize = LEADERBOARD_CHUNK,
  searchQuery = "",
  more = "none",
  onLoadMore,
  onRetry,
}: {
  items: LeaderboardItem[];
  /**
   * Reference timestamp for age-based scoring and "Xd ago" labels. Computed
   * inside a cache scope on the server (never `Date.now()` here) so
   * prerendering stays deterministic; it refreshes when the cache does.
   */
  now: number;
  sort: LeaderboardSort;
  groupByAuthor?: boolean;
  maxItems?: number;
  chunkSize?: number;
  /** Active search query, used to pin exact matches to the top. */
  searchQuery?: string;
  more?: MoreRows;
  /** Called when the last of the given rows is scrolled to and `more` is "available". */
  onLoadMore?: () => void;
  /** Called from the Retry button shown when `more` is "failed". */
  onRetry?: () => void;
}) {
  // How many rows are showing, and for which tab: a new tab starts again
  // from the first chunk.
  const [shown, setShown] = useState({ sort, count: chunkSize });
  const visible = shown.sort === sort ? shown.count : chunkSize;

  const rows = useMemo(() => {
    const built = buildRows(items, sort, groupByAuthor, now, searchQuery);
    return built.slice(0, maxItems);
  }, [items, sort, groupByAuthor, maxItems, now, searchQuery]);

  const has30DayCounts = useMemo(
    () => items.some((item) => (item.installs30d ?? 0) > 0),
    [items],
  );
  const figure = rowFigureFor(sort, {
    searching: searchQuery.trim() !== "",
    has30DayCounts,
  });

  const visibleRows = rows.slice(0, visible);
  const hasMore = visible < rows.length;
  // Every given row is showing and the rest of the list hasn't been asked for.
  const canLoadMore = !hasMore && more === "available";

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hasMore && !canLoadMore) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        if (hasMore) {
          setShown({
            sort,
            count: Math.min(visible + chunkSize, rows.length),
          });
        } else {
          onLoadMore?.();
        }
      },
      { rootMargin: "600px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, canLoadMore, rows.length, chunkSize, onLoadMore, sort, visible]);

  return (
    <div>
      {visibleRows.length > 0 ? (
        // One heading over each column of rows, at the figures' edge.
        <div className="mb-1.5 grid grid-cols-1 gap-x-12 text-right text-xs text-text-tertiary lg:grid-cols-2">
          <span className="hidden lg:block" aria-hidden="true">
            {FIGURE_HEADING[figure]}
          </span>
          <span>{FIGURE_HEADING[figure]}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-x-12 gap-y-0.5 lg:grid-cols-2">
        {visibleRows.map((row) => {
          if (row.kind === "more") {
            return (
              <MoreRow
                key={`more-${sort}-${row.author}`}
                author={row.author}
                count={row.count}
                totalMetric={row.totalMetric}
                sort={row.sort}
              />
            );
          }
          return (
            <ItemRow
              key={row.item.slug}
              rank={row.rank}
              item={row.item}
              display={figureText(row.item, figure, now)}
            />
          );
        })}
      </div>

      {visibleRows.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          No plugins to show yet.
        </div>
      ) : null}

      {hasMore || canLoadMore ? (
        <div ref={sentinelRef} className="h-10" aria-hidden />
      ) : null}

      {!hasMore && more === "loading" ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Loading more plugins…
        </p>
      ) : null}

      {!hasMore && more === "failed" ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          The rest of the list didn’t load.{" "}
          <button
            type="button"
            onClick={onRetry}
            className="border-b border-dashed border-input text-foreground"
          >
            Try again
          </button>
        </p>
      ) : null}
    </div>
  );
}
