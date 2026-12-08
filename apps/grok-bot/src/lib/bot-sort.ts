import type { BotListItem } from "@/data/bots";

export type BotSort = "trending" | "installs" | "recent";

export const BOT_SORTS: [BotSort, string][] = [
  ["trending", "Trending"],
  ["installs", "Top"],
  ["recent", "New"],
];

type Ranked = Pick<
  BotListItem,
  "id" | "installs" | "installsRecent" | "submittedAt" | "reviewedAt"
>;

export const botListedAt = (bot: Pick<Ranked, "submittedAt" | "reviewedAt">) =>
  new Date(bot.reviewedAt ?? bot.submittedAt).getTime();

const newestFirst = (a: Ranked, b: Ranked) =>
  botListedAt(b) - botListedAt(a) || a.id.localeCompare(b.id);

/**
 * The order of the Bots list: adds in the last 30 days for Trending,
 * all-time adds for Top (and to break Trending's ties), then newest listed
 * first.
 */
export function compareBots(sort: BotSort): (a: Ranked, b: Ranked) => number {
  switch (sort) {
    case "trending":
      return (a, b) =>
        b.installsRecent - a.installsRecent ||
        b.installs - a.installs ||
        newestFirst(a, b);
    case "installs":
      return (a, b) => b.installs - a.installs || newestFirst(a, b);
    case "recent":
      return newestFirst;
    default: {
      const unhandled: never = sort;
      return unhandled;
    }
  }
}
