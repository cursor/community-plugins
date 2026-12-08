import "server-only";

import { cache } from "react";
import slugify from "slugify";
import { type Body, bodyForShape } from "@/lib/avatar";
import { compareBots } from "@/lib/bot-sort";
import { creatorHandle } from "@/lib/creator-handle";
import { CACHE_ON, cached } from "@/lib/data-cache";
import { createClient as createAdminClient } from "@/utils/supabase/admin-client";
import { allRows, allRowsIn } from "@/utils/supabase/all-rows";

export type BotStatus = "pending" | "listed" | "declined" | "unlisted";
export type AiReviewStatus =
  | "queued"
  | "reviewing"
  | "safe"
  | "flagged"
  | "error";
export type AiReview =
  | {
      verdict: "safe" | "suspicious" | "malicious";
      severity: "low" | "medium" | "high";
      categories: string[];
      reasons: string[];
      summary: string;
      model: string;
    }
  | { error: string };

export type DirectoryBot = {
  id: string;
  slug: string;
  shareId: string;
  name: string;
  description: string;
  body: Body;
  color: string;
  category: string;
  status: BotStatus;
  reviewNote: string | null;
  installs: number;
  /** Installs over the last 30 days, for Trending. */
  installsRecent: number;
  submittedAt: string;
  reviewedAt: string | null;
  aiReviewStatus: AiReviewStatus | null;
  aiReview: AiReview | null;
  creator: {
    name: string;
    image: string | null;
    xHandle: string | null;
    /**
     * The handle of the profile that lists this creator's bots and apps
     * (/u/<handle>): the member who submitted the bot, when their
     * profile is public.
     */
    profile: string | null;
    /**
     * The name is the one on the bot's share card (or the marketplace's
     * creator); otherwise the bot is credited to its submitter's profile.
     */
    fromCard: boolean;
  };
  /** Imported from the official marketplace, where it also stays listed. */
  fromMarketplace: boolean;
  /**
   * Its owner took it out of the directory themselves (set only by
   * listBotsByOwner; an admin's unlisting isn't theirs to undo).
   */
  removedByOwner: boolean;
  /** The member who submitted it, when their profile is public. */
  submitter: string | null;
};

/**
 * What a row in the Bots list shows, filters and searches. Sending only this
 * (and only the first rows in the home page HTML) keeps initial loads small.
 */
export type BotListItem = Pick<
  DirectoryBot,
  | "id"
  | "slug"
  | "shareId"
  | "name"
  | "description"
  | "body"
  | "color"
  | "category"
  | "installs"
  | "installsRecent"
  | "submittedAt"
  | "reviewedAt"
> & {
  creator: Pick<DirectoryBot["creator"], "name" | "xHandle" | "profile">;
};

const LIST_DESCRIPTION_CHARS = 200;

export function toBotListItem(bot: DirectoryBot): BotListItem {
  const description =
    bot.description.length > LIST_DESCRIPTION_CHARS
      ? `${bot.description.slice(0, LIST_DESCRIPTION_CHARS).trimEnd()}…`
      : bot.description;
  return {
    id: bot.id,
    slug: bot.slug,
    shareId: bot.shareId,
    name: bot.name,
    description,
    body: bot.body,
    color: bot.color,
    category: bot.category,
    installs: bot.installs,
    installsRecent: bot.installsRecent,
    submittedAt: bot.submittedAt,
    reviewedAt: bot.reviewedAt,
    creator: {
      name: bot.creator.name,
      xHandle: bot.creator.xHandle,
      profile: bot.creator.profile,
    },
  };
}

export type BotsFirstPage = {
  /** The first rows, in Trending order. */
  bots: BotListItem[];
  /** How many listed bots match the chosen category (or all of them). */
  total: number;
  /** Category ids that hold at least one listed bot, for the filter chips. */
  categories: string[];
};

type BotRow = {
  id: string;
  slug: string;
  share_id: string;
  name: string;
  description: string;
  avatar_shape: string;
  avatar_color: string;
  category: string;
  status: BotStatus;
  review_note: string | null;
  source: string;
  owner_id: string | null;
  creator_name: string | null;
  creator_image: string | null;
  creator_x_handle: string | null;
  install_count: number;
  submitted_at: string;
  reviewed_at: string | null;
  ai_review_status: AiReviewStatus | null;
  ai_review: AiReview | null;
};

const BOT_COLUMNS =
  "id, slug, share_id, name, description, avatar_shape, avatar_color, category, status, review_note, source, owner_id, creator_name, creator_image, creator_x_handle, install_count, submitted_at, reviewed_at, ai_review_status, ai_review";

type Owner = {
  id: string;
  name: string;
  image: string | null;
  slug: string;
  social_x_link: string | null;
  x_handle: string | null;
};

function xHandleFromLink(link: string | null): string | null {
  const match = link?.match(/(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})/i);
  return match?.[1] ?? null;
}

async function toDirectoryBots(
  rows: BotRow[],
  recent?: Map<string, number>,
): Promise<DirectoryBot[]> {
  // Owner profiles are shared with cursor.directory; only public ones are
  // shown as bylines (users RLS is owner-only, so read them as admin).
  const ownerIds = [
    ...new Set(rows.map((r) => r.owner_id).filter((id): id is string => !!id)),
  ];
  const owners = new Map<string, Owner>();
  if (ownerIds.length > 0) {
    const admin = await createAdminClient();
    const found = await allRowsIn<Owner>(ownerIds, (group, from, to) =>
      admin
        .from("users")
        .select("id, name, image, slug, social_x_link, x_handle", {
          count: "exact",
        })
        .in("id", group)
        .eq("public", true)
        .order("id")
        .range(from, to),
    );
    for (const owner of found) owners.set(owner.id, owner);
  }
  return rows.map((row) => {
    const owner = row.owner_id ? owners.get(row.owner_id) : undefined;
    const profile = owner ? creatorHandle(owner) : null;
    return {
      id: row.id,
      slug: row.slug,
      shareId: row.share_id,
      name: row.name,
      description: row.description,
      body: bodyForShape(row.avatar_shape),
      color: row.avatar_color,
      category: row.category,
      status: row.status,
      reviewNote: row.review_note,
      installs: row.install_count,
      installsRecent: recent?.get(row.id) ?? 0,
      submittedAt: row.submitted_at,
      reviewedAt: row.reviewed_at,
      aiReviewStatus: row.ai_review_status,
      aiReview: row.ai_review,
      // The author x.ai names (marketplace creator, or saved at submission)
      // comes first; otherwise the submitter's public profile.
      creator: row.creator_name
        ? {
            name: row.creator_name,
            image: row.creator_image,
            xHandle: row.creator_x_handle,
            profile,
            fromCard: true,
          }
        : owner
          ? {
              name: owner.name,
              image: owner.image,
              xHandle: owner.x_handle ?? xHandleFromLink(owner.social_x_link),
              profile,
              fromCard: false,
            }
          : {
              name: "Grok Bot community",
              image: null,
              xHandle: null,
              profile: null,
              fromCard: false,
            },
      fromMarketplace: row.source === "marketplace",
      removedByOwner: false,
      submitter: owner?.name ?? null,
    };
  });
}

async function loadListedBots(): Promise<DirectoryBot[]> {
  const admin = await createAdminClient();
  const [rows, velocity] = await Promise.all([
    allRows<BotRow>((from, to) =>
      admin
        .from("grok_bots")
        .select(BOT_COLUMNS, { count: "exact" })
        .eq("status", "listed")
        .order("id")
        .range(from, to),
    ),
    allRows<{ bot_id: string; installs_window: number }>((from, to) =>
      admin
        .rpc(
          "grok_bot_install_velocity",
          { window_days: 30 },
          { count: "exact" },
        )
        .order("bot_id")
        .range(from, to),
    ),
  ]);
  const recent = new Map<string, number>(
    velocity.map((v) => [v.bot_id, v.installs_window]),
  );
  return toDirectoryBots(rows, recent);
}

// A cache entry holds 2 MB and the list grows by the day, so it's kept in
// pieces of this many bots.
const CHUNK = 300;

// Pieces refreshed at the same moment are cut from one read. It's shared
// only while it's under way: a finished read is never reused, so a change
// that expires the cache is always read afresh.
let reading: Promise<DirectoryBot[]> | null = null;
function readListedBots(): Promise<DirectoryBot[]> {
  reading ??= loadListedBots().finally(() => {
    reading = null;
  });
  return reading;
}

const listedBotsChunk = cached(
  "listed-bots-chunk",
  ["bots"],
  async (index: number) => {
    const all = await readListedBots();
    return {
      total: all.length,
      // The review is for admins; public lists don't carry it.
      bots: all
        .slice(index * CHUNK, (index + 1) * CHUNK)
        .map((bot) => ({ ...bot, aiReview: null })),
    };
  },
);

/** Every listed bot, with its adds in the last 30 days. */
export async function listListedBots(): Promise<DirectoryBot[]> {
  if (!CACHE_ON) return loadListedBots();
  const first = await listedBotsChunk(0);
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(first.total / CHUNK) - 1 }, (_, i) =>
      listedBotsChunk(i + 1),
    ),
  );
  // Pieces refreshed a moment apart can overlap by a bot.
  const seen = new Set<string>();
  return [first, ...rest]
    .flatMap((piece) => piece.bots)
    .filter((bot) => !seen.has(bot.id) && seen.add(bot.id));
}

const cachedFirstBotsPage = cached(
  "listed-bots-first-page",
  ["bots"],
  async (limit: number, category: string | null): Promise<BotsFirstPage> => {
    const all = await listListedBots();
    const categories = [...new Set(all.map((b) => b.category))];
    const filtered = category
      ? all.filter((b) => b.category === category)
      : all;
    const sorted = [...filtered].sort(compareBots("trending"));
    return {
      bots: sorted.slice(0, limit).map(toBotListItem),
      total: sorted.length,
      categories,
    };
  },
);

/**
 * The first rows of the Bots list in Trending order, with the total count and
 * populated categories, so the home page doesn't serialize thousands of bots
 * into HTML on every visit.
 */
export function firstBotsPage({
  limit = 60,
  category = null,
}: {
  limit?: number;
  category?: string | null;
} = {}): Promise<BotsFirstPage> {
  return cachedFirstBotsPage(limit, category);
}

const RELATED = 3;

/**
 * The most added bots in a category: what a bot's page shows under "More
 * in". One more than a page shows, so the bot itself can be left out.
 */
const topInCategory = cached(
  "top-in-category",
  ["bots"],
  async (category: string): Promise<DirectoryBot[]> =>
    (await listListedBots())
      .filter((b) => b.category === category)
      .sort(
        (a, b) =>
          b.installsRecent - a.installsRecent || b.installs - a.installs,
      )
      .slice(0, RELATED + 1),
);

/** Other bots in the same category, most added first. */
export async function listRelatedBots(
  bot: DirectoryBot,
): Promise<DirectoryBot[]> {
  return (await topInCategory(bot.category))
    .filter((b) => b.id !== bot.id)
    .slice(0, RELATED);
}

async function loadListedBot(slug: string): Promise<DirectoryBot | null> {
  const admin = await createAdminClient();
  const { data, error } = await admin
    .from("grok_bots")
    .select(BOT_COLUMNS)
    .eq("slug", slug)
    .eq("status", "listed")
    .maybeSingle();
  // A failed read must not be cached as "no such bot".
  if (error) throw new Error(error.message);
  if (!data) return null;
  const [bot] = await toDirectoryBots([data as BotRow]);
  return bot;
}

/** One listed bot. A page asks twice (metadata, then the page): once each. */
export const getListedBot = cache(
  cached("listed-bot", ["bots"], loadListedBot),
);

/** A member's listed bots, most added first: what their profile shows. */
export async function listListedBotsByOwner(
  ownerId: string,
): Promise<DirectoryBot[]> {
  const admin = await createAdminClient();
  const rows = await allRows<BotRow>((from, to) =>
    admin
      .from("grok_bots")
      .select(BOT_COLUMNS, { count: "exact" })
      .eq("owner_id", ownerId)
      .eq("status", "listed")
      .order("install_count", { ascending: false })
      .order("reviewed_at", { ascending: false, nullsFirst: false })
      .order("id")
      .range(from, to),
  );
  return toDirectoryBots(rows);
}

export async function listBotsByOwner(
  ownerId: string,
): Promise<DirectoryBot[]> {
  const admin = await createAdminClient();
  const rows = await allRows<BotRow>((from, to) =>
    admin
      .from("grok_bots")
      .select(BOT_COLUMNS, { count: "exact" })
      .eq("owner_id", ownerId)
      .order("submitted_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const [bots, removed] = await Promise.all([
    toDirectoryBots(rows),
    removedByOwner(
      rows.filter((r) => r.status === "unlisted").map((r) => r.id),
      ownerId,
    ),
  ]);
  return bots.map((bot) => ({ ...bot, removedByOwner: removed.has(bot.id) }));
}

/**
 * Which of these unlisted bots their owner took down themselves: the ones
 * whose latest unlisting in the moderation log is the owner's own.
 */
export async function removedByOwner(
  botIds: string[],
  ownerId: string,
): Promise<Set<string>> {
  if (botIds.length === 0) return new Set();
  const admin = await createAdminClient();
  const events = await allRowsIn<{
    id: number;
    bot_id: string;
    actor_id: string | null;
  }>(botIds, (group, from, to) =>
    admin
      .from("grok_bot_moderation_events")
      .select("id, bot_id, actor_id", { count: "exact" })
      .in("bot_id", group)
      .eq("action", "unlist")
      .order("id")
      .range(from, to),
  );
  const latest = new Map<string, string | null>();
  for (const e of events.sort((a, b) => a.id - b.id)) {
    latest.set(e.bot_id, e.actor_id);
  }
  return new Set(
    [...latest].filter(([, actor]) => actor === ownerId).map(([id]) => id),
  );
}

export async function listBotsForReview(): Promise<DirectoryBot[]> {
  const admin = await createAdminClient();
  const rows = await allRows<BotRow>((from, to) =>
    admin
      .from("grok_bots")
      .select(BOT_COLUMNS, { count: "exact" })
      .eq("status", "pending")
      .order("submitted_at", { ascending: true })
      .order("id")
      .range(from, to),
  );
  // Flagged and failed reviews need a person first; then bots still being
  // checked. Oldest first within each.
  const rank: Record<string, number> = {
    flagged: 0,
    error: 1,
    reviewing: 2,
    queued: 3,
  };
  const bots = await toDirectoryBots(rows);
  return bots.sort(
    (a, b) =>
      (rank[a.aiReviewStatus ?? ""] ?? 4) - (rank[b.aiReviewStatus ?? ""] ?? 4),
  );
}

export async function getBotByShareId(shareId: string): Promise<{
  id: string;
  slug: string;
  status: BotStatus;
  owner_id: string | null;
} | null> {
  const admin = await createAdminClient();
  const { data } = await admin
    .from("grok_bots")
    .select("id, slug, status, owner_id")
    .eq("share_id", shareId)
    .maybeSingle();
  return data;
}

/** A URL slug from the bot's name, made unique with a short suffix. */
export async function uniqueBotSlug(name: string): Promise<string> {
  const base =
    slugify(name, { lower: true, strict: true }).slice(0, 60) || "bot";
  const admin = await createAdminClient();
  const { data } = await admin
    .from("grok_bots")
    .select("slug")
    .like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Bots in the given statuses, most recently reviewed first (admin views). */
export async function listBotsByStatus(
  statuses: BotStatus[],
): Promise<DirectoryBot[]> {
  const admin = await createAdminClient();
  const rows = await allRows<BotRow>((from, to) =>
    admin
      .from("grok_bots")
      .select(BOT_COLUMNS, { count: "exact" })
      .in("status", statuses)
      .order("reviewed_at", { ascending: false, nullsFirst: false })
      .order("submitted_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  return toDirectoryBots(rows);
}

export async function countBotsByStatus(): Promise<Record<BotStatus, number>> {
  const admin = await createAdminClient();
  const counts: Record<BotStatus, number> = {
    pending: 0,
    listed: 0,
    declined: 0,
    unlisted: 0,
  };
  await Promise.all(
    (Object.keys(counts) as BotStatus[]).map(async (status) => {
      const { count } = await admin
        .from("grok_bots")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      counts[status] = count ?? 0;
    }),
  );
  return counts;
}

export type ModerationEvent = {
  id: number;
  createdAt: string;
  action: string;
  source: "web" | "mcp" | "ai" | "system";
  actor: string | null;
  reason: string | null;
};

/** Moderation history per bot, newest first, with admins' names. */
export async function listModerationHistory(
  botIds: string[],
): Promise<Map<string, ModerationEvent[]>> {
  const history = new Map<string, ModerationEvent[]>();
  if (botIds.length === 0) return history;
  const admin = await createAdminClient();
  type EventRow = {
    id: number;
    created_at: string;
    bot_id: string;
    action: string;
    source: ModerationEvent["source"];
    actor_id: string | null;
    reason: string | null;
  };
  const events = (
    await allRowsIn<EventRow>(botIds, (group, from, to) =>
      admin
        .from("grok_bot_moderation_events")
        .select("id, created_at, bot_id, action, source, actor_id, reason", {
          count: "exact",
        })
        .in("bot_id", group)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    )
  ).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
  const actorIds = [
    ...new Set(
      events.map((e) => e.actor_id).filter((id): id is string => !!id),
    ),
  ];
  const names = new Map<string, string>();
  const users = await allRowsIn<{ id: string; name: string }>(
    actorIds,
    (group, from, to) =>
      admin
        .from("users")
        .select("id, name", { count: "exact" })
        .in("id", group)
        .order("id")
        .range(from, to),
  );
  for (const u of users) names.set(u.id, u.name);
  for (const e of events) {
    const list = history.get(e.bot_id) ?? [];
    list.push({
      id: e.id,
      createdAt: e.created_at,
      action: e.action,
      source: e.source,
      actor: e.actor_id ? (names.get(e.actor_id) ?? "An admin") : null,
      reason: e.reason,
    });
    history.set(e.bot_id, list);
  }
  return history;
}
