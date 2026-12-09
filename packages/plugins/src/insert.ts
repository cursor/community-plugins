/**
 * Pure plugin insert.
 *
 * Wrapped by cursor.directory's `createPluginAction` and the Grok Bot
 * Directory's `submitApp` for the auth'd user-submission paths, and by the
 * seed scripts for bulk import. Callers stay responsible for auth,
 * rate-limiting, and cache revalidation — this lib only touches the database
 * and (optionally) enqueues the security scan.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { refreshGrokBotAddable } from "./grok-bot-add";
import { enqueuePluginScan } from "./queue";
import {
  dbDerivedPluginSlug,
  RESERVED_PLUGIN_SLUGS,
  resolveComponentSlug,
} from "./slug";

type ComponentInput = {
  type: string;
  name: string;
  slug?: string;
  description?: string | null;
  content?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type InsertPluginInput = {
  name: string;
  /** Must be unused; when omitted the database derives one from `name`. */
  slug?: string;
  description: string;
  logo?: string | null;
  repository?: string | null;
  homepage?: string | null;
  license?: string | null;
  keywords?: string[];
  author_name?: string | null;
  author_url?: string | null;
  author_avatar?: string | null;
  components: ComponentInput[];
};

export type InsertPluginOptions = {
  ownerId: string | null;
  /** Free-form provenance string, e.g. 'user', 'seed:cursor-spec'. */
  source: string;
  /** GitHub's stable numeric repo id; enables idempotent re-imports. */
  githubRepoId?: number | null;
  /**
   * When true, publish immediately as `active=true, scan_status='unscanned'`
   * and skip the security scan. Used for the curated bulk seed.
   *
   * When false (default for user submissions): insert as `active=false,
   * scan_status='pending'` and enqueue the scan via `enqueuePluginScan`.
   */
  skipScan?: boolean;
  /**
   * When true, insert as `active=false, scan_status='unscanned'` and don't
   * queue the scan: the plugin waits, hidden, until something queues it. Used
   * by bulk imports that mustn't crowd members' submissions out of the scan
   * queue; the Grok Bot Directory's feed-parked-scans cron queues parked
   * plugins a few at a time. Give them an `import:…` source. Wins over
   * `skipScan`.
   */
  park?: boolean;
};

export class InsertPluginError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "duplicate_name"
      | "duplicate_repo"
      | "components_failed"
      | "insert_failed",
  ) {
    super(message);
    this.name = "InsertPluginError";
  }
}

async function resolvePluginSlug(
  supabase: SupabaseClient,
  input: Pick<InsertPluginInput, "name" | "slug">,
): Promise<string | undefined> {
  const candidate = input.slug
    ? input.slug.trim().toLowerCase()
    : dbDerivedPluginSlug(input.name);
  if (!RESERVED_PLUGIN_SLUGS.has(candidate)) {
    return input.slug;
  }
  const safeBase = `${candidate}-plugin`;
  const { data: taken } = await supabase
    .from("plugins")
    .select("id")
    .eq("slug", safeBase)
    .maybeSingle();
  if (!taken) return safeBase;
  return `${safeBase}-${crypto.randomUUID().slice(0, 6)}`;
}

/**
 * Inserts the plugin with a service-role client. `enqueued` reports whether
 * the security scan was queued, so a caller that can reach the drain route
 * can start it right away instead of waiting for the next cron tick.
 */
export async function insertPlugin(
  supabase: SupabaseClient,
  input: InsertPluginInput,
  options: InsertPluginOptions,
): Promise<{ id: string; slug: string; enqueued: boolean }> {
  const park = options.park === true;
  const skipScan = !park && options.skipScan === true;
  const resolvedSlug = await resolvePluginSlug(supabase, input);

  const { data: plugin, error: pluginError } = await supabase
    .from("plugins")
    .insert({
      name: input.name,
      ...(resolvedSlug ? { slug: resolvedSlug } : {}),
      description: input.description,
      logo: input.logo || null,
      repository: input.repository || null,
      homepage: input.homepage || null,
      license: input.license || null,
      keywords: input.keywords || [],
      author_name: input.author_name || null,
      author_url: input.author_url || null,
      author_avatar: input.author_avatar || null,
      owner_id: options.ownerId,
      active: skipScan,
      plan: "standard",
      scan_status: skipScan || park ? "unscanned" : "pending",
      discovery_source: options.source,
      github_repo_id: options.githubRepoId ?? null,
    })
    .select("id, slug")
    .single();

  if (pluginError) {
    if (pluginError.code === "23505") {
      // Distinguish repo-id collision (idempotent re-run) from name collision
      // so callers can decide whether it's an error or expected.
      const detail = pluginError.message?.toLowerCase() ?? "";
      if (detail.includes("github_repo_id")) {
        throw new InsertPluginError(
          "A plugin with this GitHub repository already exists.",
          "duplicate_repo",
        );
      }
      throw new InsertPluginError(
        "A plugin with this name already exists.",
        "duplicate_name",
      );
    }
    throw new InsertPluginError(
      `Failed to create plugin: ${pluginError.message}`,
      "insert_failed",
    );
  }

  const componentRows = input.components.map((comp, i) => ({
    plugin_id: plugin.id,
    type: comp.type,
    name: comp.name,
    slug: resolveComponentSlug(comp),
    description: comp.description || null,
    content: comp.content || null,
    metadata: comp.metadata || {},
    sort_order: i,
  }));

  const { error: compError } = await supabase
    .from("plugin_components")
    .insert(componentRows);

  if (compError) {
    await supabase.from("plugins").delete().eq("id", plugin.id);
    throw new InsertPluginError(
      `Failed to save plugin components: ${compError.message}`,
      "components_failed",
    );
  }

  // Until this succeeds the plugin stays out of the Grok Bot Directory
  // (grok_bot_addable defaults to false), so a failure only hides it there.
  try {
    await refreshGrokBotAddable(supabase, plugin.id);
  } catch (err) {
    console.error("Failed to set grok_bot_addable", err);
  }

  let enqueued = false;
  if (!skipScan && !park) {
    try {
      await enqueuePluginScan(supabase, plugin.id);
      enqueued = true;
    } catch (queueError) {
      // Don't fail the insert if the queue is unreachable — the
      // recover-stuck-scans cron will re-enqueue any rows left at
      // scan_status='pending' after 15 min.
      console.error("Failed to enqueue plugin scan", queueError);
    }
  }

  return { id: plugin.id, slug: plugin.slug, enqueued };
}
