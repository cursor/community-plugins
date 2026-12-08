"use client";

import Fuse from "fuse.js";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BotListItem, BotsFirstPage } from "@/data/bots";
import {
  BOT_SORTS,
  type BotSort,
  botListedAt,
  compareBots,
} from "@/lib/bot-sort";
import { CATEGORIES, categoryLabel, isCategoryId } from "@/lib/categories";
import { formatAddCount, formatRelativeDate } from "@/lib/format";
import { rankResults, SEARCH_THRESHOLD } from "@/lib/search-rank";
import { useHeld } from "@/lib/use-held";
import { SceneBot } from "./bot-art";
import { BotRow } from "./bot-row";
import { Segmented } from "./segmented";

// Filtering (and the ?q= URL update) waits this long after the last keystroke.
const SEARCH_DEBOUNCE_MS = 150;
const PAGE_SIZE = 60;

// One fetch for the visit, however often the list is shown: switching tabs
// remounts effects, and we don't want to re-download the full list.
let everyBot: Promise<BotListItem[]> | null = null;
function fetchEveryBot(): Promise<BotListItem[]> {
  everyBot ??= fetch("/api/bots")
    .then((res) => {
      if (!res.ok) throw new Error(`bots: ${res.status}`);
      return res.json() as Promise<BotListItem[]>;
    })
    .catch((err) => {
      // A failed fetch can be tried again.
      everyBot = null;
      throw err;
    });
  return everyBot;
}

/**
 * The Bots list: Trending, Top, New, with category filters and search. The
 * home page arrives with only the first rows (`first`: the top of Trending,
 * in `firstCategory` when the URL names one) instead of serializing thousands
 * of bots into HTML. The rest is fetched once from `/api/bots` when the
 * visitor focuses search, picks another category or sort, or asks for more.
 */
export function Directory({
  first,
  firstCategory,
}: {
  first: BotsFirstPage;
  firstCategory: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  // The home page keeps this list mounted while the Apps tab shows; the URL
  // is the Apps tab's then.
  const live = params.get("tab") !== "apps";
  const [search, setSearch] = useState(live ? (params.get("q") ?? "") : "");
  const [sort, setSort] = useState<BotSort>("trending");
  // An unknown category in the URL is no category, as on the server.
  const rawCategory = useHeld(params.get("category") ?? "", live);
  const urlCategory = isCategoryId(rawCategory) ? rawCategory : "";
  // A clicked category shows as chosen at once; the URL follows, and once it
  // has moved on from where the click was made it speaks for itself again.
  const [chosen, setChosen] = useState<{ value: string; from: string } | null>(
    null,
  );
  const category =
    chosen && chosen.from === urlCategory ? chosen.value : urlCategory;

  // Keep q and category in the URL (shareable, survives Back) without a
  // history entry per keystroke. The list is filtered here, so the URL is
  // rewritten in place: going through the router would ask the server for
  // the page again and hold the filter back until it answered.
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  const choose = (value: string) => {
    setChosen({ value, from: urlCategory });
    setParam("category", value);
  };

  // The input updates at once; the list and URL follow after a short pause.
  const [query, setQuery] = useState(() => search.trim());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Shown again after the other tab: start from the URL, which the switch
  // reset. (Effects run again each time a hidden list is shown.)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q") ?? "";
    setSearch(q);
    setQuery(q.trim());
    setChosen(null);
  }, []);
  const onSearch = (value: string) => {
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setQuery(value.trim());
      setParam("q", value);
    }, SEARCH_DEBOUNCE_MS);
  };
  const clearSearch = () => {
    clearTimeout(timer.current);
    setSearch("");
    setQuery("");
    setParam("q", "");
  };

  const [all, setAll] = useState<BotListItem[] | null>(null);
  const [loadState, setLoadState] = useState<"idle" | "loading" | "failed">(
    "idle",
  );
  const loading = useRef(false);
  const loadAll = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    setLoadState("loading");
    try {
      setAll(await fetchEveryBot());
      setLoadState("idle");
    } catch {
      loading.current = false;
      setLoadState("failed");
    }
  }, []);

  const searching = query.length >= 2;
  const fuse = useMemo(
    () =>
      all &&
      searching &&
      new Fuse(all, {
        keys: [
          { name: "name", weight: 3 },
          { name: "creator.name", weight: 1.5 },
          { name: "creator.xHandle", weight: 1 },
          { name: "description", weight: 0.5 },
        ],
        threshold: SEARCH_THRESHOLD,
        ignoreLocation: true,
        minMatchCharLength: 2,
        includeScore: true,
      }),
    [all, searching],
  );

  // The page arrived with the top of Trending in one category (or none);
  // anything else needs every bot.
  const needsAll =
    searching || category !== firstCategory || sort !== "trending";
  useEffect(() => {
    if (needsAll) loadAll();
  }, [needsAll, loadAll]);

  const listed = useMemo(() => {
    if (!all) return null;
    const order = compareBots(sort);
    // The chosen sort orders the list, and settles ties between search
    // results that match equally well.
    const matched = fuse
      ? rankResults(fuse.search(query), query, order)
      : [...all].sort(order);
    const counts = fuse
      ? Object.fromEntries(
          CATEGORIES.map((c) => [
            c.id,
            matched.filter((b) => b.category === c.id).length,
          ]),
        )
      : null;
    const bots = matched.filter((b) => !category || b.category === category);
    return { bots, counts };
  }, [all, fuse, query, category, sort]);

  const bots = listed ? listed.bots : first.bots;
  const total = listed ? listed.bots.length : first.total;
  const counts = listed?.counts ?? null;

  // A category with no bots isn't offered. The one in the URL still is, so
  // it can be turned off.
  const populatedCategories = useMemo(
    () =>
      all ? new Set(all.map((b) => b.category)) : new Set(first.categories),
    [all, first.categories],
  );
  const shownCategories = CATEGORIES.filter(
    (c) => c.id === category || populatedCategories.has(c.id),
  );

  // The answer isn't here yet: a search, sort or category chosen before every
  // bot has arrived. The rows on the page stay, dimmed, until it is.
  const waiting = !all && needsAll;
  const failed = waiting && loadState === "failed";
  const empty = !waiting && total === 0;

  return (
    <>
      <form className="search" onSubmit={(e) => e.preventDefault()}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          // Start fetching before the first keystroke.
          onFocus={loadAll}
          placeholder="Search by creator or bot name"
          aria-label="Search bots"
        />
        {search && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Clear search"
            onClick={clearSearch}
          >
            ×
          </button>
        )}
      </form>
      <fieldset className="chips cats" aria-label="Categories">
        <button
          type="button"
          className={`chip${category ? "" : " on"}`}
          aria-pressed={!category}
          onClick={() => choose("")}
        >
          All
        </button>
        {shownCategories.map((c) => (
          <button
            key={c.id}
            type="button"
            // While searching, categories without matches fade instead of
            // showing counts, so the chips keep their width.
            className={`chip${category === c.id ? " on" : ""}${counts && counts[c.id] === 0 ? " no-match" : ""}`}
            aria-pressed={category === c.id}
            onClick={() => choose(category === c.id ? "" : c.id)}
          >
            {c.label}
          </button>
        ))}
      </fieldset>

      {failed ? (
        <div className="empty" data-testid="bots-failed">
          <p>Couldn’t load the bots to search. Check your connection.</p>
          <button type="button" className="btn btn-gray" onClick={loadAll}>
            Try again
          </button>
        </div>
      ) : empty ? (
        <div className="empty" data-testid="empty-state">
          <SceneBot
            body="blob"
            color="black"
            face="neutral"
            className="empty-bot"
            testId="empty-bot"
          />
          <p>
            {query
              ? `No bots found for "${query}"${category ? ` in ${categoryLabel(category)}` : ""}`
              : category
                ? `No bots in ${categoryLabel(category)} yet`
                : "No bots listed yet"}
          </p>
          <Link href="/submit" className="btn btn-gray">
            Submit a bot
          </Link>
        </div>
      ) : (
        <div
          className={waiting ? "is-pending" : undefined}
          aria-busy={waiting || undefined}
          data-testid={waiting ? "bots-pending" : undefined}
        >
          <BotSection
            // A new search, category or sort starts from the first page,
            // once its rows are here.
            key={waiting ? "bots" : `${query}:${category}:${sort}`}
            title={
              searching && !waiting
                ? "Results"
                : sort === "trending"
                  ? "Trending bots"
                  : sort === "installs"
                    ? "Most added"
                    : "New bots"
            }
            bots={bots}
            total={total}
            sort={sort}
            onSort={setSort}
            loadState={all ? "idle" : loadState}
            onMore={loadAll}
          />
        </div>
      )}
    </>
  );
}

function BotSection({
  title,
  bots,
  total,
  sort,
  onSort,
  loadState,
  onMore,
}: {
  title: string;
  /** The rows there are to show so far; fewer than `total` until every bot has loaded. */
  bots: BotListItem[];
  total: number;
  sort: BotSort;
  onSort: (sort: BotSort) => void;
  loadState: "idle" | "loading" | "failed";
  /** Fetches every bot, when more are wanted than the page arrived with. */
  onMore: () => void;
}) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const wanted = Math.min(shown, total);
  const missing = bots.length < wanted;
  return (
    <div className="section" data-testid="bots-list">
      <div className="section-head">
        <h2>
          {title} <span className="muted section-count">{total}</span>
        </h2>
        <Segmented
          label="Sort bots"
          value={sort}
          onChange={onSort}
          options={BOT_SORTS.map(([id, label]) => ({ id, label }))}
        />
      </div>
      {bots.slice(0, shown).map((bot, i) => (
        <BotRow
          key={bot.id}
          bot={bot}
          rank={i + 1}
          metric={
            sort === "recent"
              ? formatRelativeDate(new Date(botListedAt(bot)).toISOString())
              : formatAddCount(bot.installs)
          }
        />
      ))}
      {missing && loadState === "failed" ? (
        <button
          type="button"
          className="btn btn-gray show-more"
          onClick={onMore}
        >
          Couldn’t load more. Try again
        </button>
      ) : (
        total > shown && (
          <button
            type="button"
            className="btn btn-gray show-more"
            disabled={missing && loadState === "loading"}
            onClick={() => {
              setShown((n) => n + PAGE_SIZE);
              if (bots.length < total) onMore();
            }}
          >
            {missing && loadState === "loading"
              ? "Loading more…"
              : `Show more (${total - shown} more)`}
          </button>
        )
      )}
    </div>
  );
}
