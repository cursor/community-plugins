"use client";

import Fuse, { type IFuseOptions } from "fuse.js";
import Link from "next/link";
import { useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type MoreRows,
  PluginLeaderboard,
} from "@/components/plugins/plugin-leaderboard";
import {
  LEADERBOARD_CHUNK,
  type LeaderboardItem,
  type LeaderboardSnapshot,
} from "@/lib/plugins/leaderboard";
import { GlobalSearchInput } from "./global-search-input";
import { HeroTitle } from "./hero-title";

const FUSE_OPTIONS: IFuseOptions<LeaderboardItem> = {
  keys: [
    { name: "name", weight: 3 },
    { name: "slug", weight: 1.5 },
    { name: "author", weight: 1 },
    { name: "description", weight: 0.5 },
  ],
  threshold: 0.35,
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 2,
};

/**
 * Every plugin, fetched when it's needed: the page is sent with only the
 * first rows of each tab.
 */
type FullList =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; snapshot: LeaderboardSnapshot }
  | { status: "failed" };

async function fetchFullList(): Promise<LeaderboardSnapshot> {
  const response = await fetch("/api/plugins/listing");
  if (!response.ok) {
    throw new Error(`The plugin list answered ${response.status}`);
  }
  const snapshot = (await response.json()) as LeaderboardSnapshot;
  if (!Array.isArray(snapshot?.items)) {
    throw new Error("The plugin list is malformed");
  }
  return snapshot;
}

function moreRows(fullList: FullList): MoreRows {
  switch (fullList.status) {
    case "idle":
      return "available";
    case "loading":
      return "loading";
    case "failed":
      return "failed";
    case "ready":
      return "none";
    default: {
      const unhandled: never = fullList;
      return unhandled;
    }
  }
}

export function Startpage({
  initialItems,
  totalUsers,
  generatedAt,
}: {
  /** The first rows of every tab; the rest is fetched when it's needed. */
  initialItems: LeaderboardItem[];
  totalUsers: number;
  /** When `initialItems` was built: the reference time for ranking it. */
  generatedAt: number;
}) {
  const [search] = useQueryState("q", { defaultValue: "" });
  const [fullList, setFullList] = useState<FullList>({ status: "idle" });
  // Set as soon as someone shows they are about to search, so the search
  // index is built when the list arrives rather than on the first keystroke
  // after it.
  const [searchWanted, setSearchWanted] = useState(false);
  const requested = useRef(false);

  const loadFullList = useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    setFullList({ status: "loading" });
    fetchFullList().then(
      (snapshot) => setFullList({ status: "ready", snapshot }),
      () => setFullList({ status: "failed" }),
    );
  }, []);

  // A failed load isn't retried on its own: the row that asks for more stays
  // on screen and would ask again without end.
  const retryFullList = useCallback(() => {
    requested.current = false;
    loadFullList();
  }, [loadFullList]);

  const prepareSearch = useCallback(() => {
    setSearchWanted(true);
    loadFullList();
  }, [loadFullList]);

  // Don't enter search mode on the first character: Fuse needs two
  // characters to match (`minMatchCharLength: 2`), so filtering at one
  // character would always flash the "no plugins found" empty state.
  const query = search.trim();
  const isSearching = query.length >= 2;

  // Covers arriving on a link that already has a search in it (`/?q=…`).
  useEffect(() => {
    if (query) prepareSearch();
  }, [query, prepareSearch]);

  const snapshot = fullList.status === "ready" ? fullList.snapshot : null;

  const fuse = useMemo(
    () =>
      snapshot && searchWanted ? new Fuse(snapshot.items, FUSE_OPTIONS) : null,
    [snapshot, searchWanted],
  );

  const results = useMemo(
    () => (isSearching && fuse ? fuse.search(query).map((r) => r.item) : null),
    [isSearching, fuse, query],
  );

  return (
    <div className="page-shell pb-24 pt-28 md:pt-36">
      <div className="relative mx-auto flex w-full flex-col gap-6">
        <div>
          <HeroTitle totalUsers={totalUsers} />

          <div className="mx-auto mb-20 w-full max-w-[720px]">
            <GlobalSearchInput onFocus={prepareSearch} />
          </div>

          {!isSearching ? (
            <div className="mx-auto mb-14 w-full max-w-[880px]">
              <PluginLeaderboard
                items={snapshot?.items ?? initialItems}
                now={snapshot?.generatedAt ?? generatedAt}
                // Until the full list is here, only the first rows of each
                // tab are known, so nothing past them can be ranked.
                maxItems={snapshot ? undefined : LEADERBOARD_CHUNK}
                more={moreRows(fullList)}
                onLoadMore={loadFullList}
                onRetry={retryFullList}
              />
            </div>
          ) : results && results.length > 0 && snapshot ? (
            <div className="mx-auto mb-14 w-full max-w-[880px]">
              <PluginLeaderboard
                items={results}
                now={snapshot.generatedAt}
                searchQuery={query}
              />
            </div>
          ) : results ? (
            <div className="mt-16 flex flex-col items-center">
              <p className="text-sm text-muted-foreground">
                No plugins found for &quot;{search}&quot;
              </p>
              <Link
                href="/plugins/new"
                className="mt-2 border-b border-dashed border-input text-sm text-muted-foreground hover:text-foreground"
              >
                Submit a plugin
              </Link>
            </div>
          ) : fullList.status === "failed" ? (
            <div className="mt-16 flex flex-col items-center">
              <p className="text-sm text-muted-foreground">
                Search couldn&rsquo;t load the plugin list.
              </p>
              <button
                type="button"
                onClick={retryFullList}
                className="mt-2 border-b border-dashed border-input text-sm text-muted-foreground hover:text-foreground"
              >
                Try again
              </button>
            </div>
          ) : (
            <p
              className="mt-16 text-center text-sm text-muted-foreground"
              aria-live="polite"
            >
              Searching…
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
