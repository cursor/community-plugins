"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ClaimOutcome, claimApp } from "@/lib/app-claim";
import {
  type EditAppInput,
  type EditAppOutcome,
  editApp,
  type RefreshAppOutcome,
  refreshApp,
} from "@/lib/app-owner";
import { getViewer } from "@/lib/auth";
import { creatorPath } from "@/lib/creator-handle";
import { CREDIT_CHANGED, cardAuthor } from "@/lib/credit";
import { expireListings } from "@/lib/data-cache";
import { getPublicTemplate } from "@/lib/grok-bot-api";
import { submitLimit } from "@/lib/rate-limit";
import { type RefreshOutcome, refreshBot } from "@/lib/refresh-bot";
import { createClient as createAdminClient } from "@/utils/supabase/admin-client";

// What a member can do to their own submissions without an admin: take a bot
// out of the directory, bring a bot or an app up to date with its source,
// edit an app's details, claim an app nobody owns, and choose the name their
// bots are credited to.

export type MineResult =
  | { ok: true; changed: number }
  | { ok: false; error: "signed_out" | "invalid" | "not_found" };

const REMOVED_BY_OWNER = "Removed by its owner";

/**
 * Takes one of the member's own bots out of the directory (or withdraws it
 * from review). It stops being listed at once; they can submit it again
 * later, and it's reviewed again then.
 */
export async function removeMyBot(botId: string): Promise<MineResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  if (!z.string().uuid().safeParse(botId).success)
    return { ok: false, error: "invalid" };
  const admin = await createAdminClient();
  const { data: before } = await admin
    .from("grok_bots")
    .select("id, slug, status, category, review_note")
    .eq("id", botId)
    .eq("owner_id", viewer.id)
    .in("status", ["pending", "listed"])
    .maybeSingle();
  if (!before) return { ok: false, error: "not_found" };

  const after = {
    status: "unlisted" as const,
    review_note: null,
    reviewed_at: new Date().toISOString(),
  };
  const { error } = await admin
    .from("grok_bots")
    .update(after)
    .eq("id", botId)
    .eq("owner_id", viewer.id);
  if (error) throw error;
  // The same log admins' decisions go to; the owner being the actor is what
  // marks it as theirs to undo (removedByOwner in data/bots.ts).
  const { error: logError } = await admin
    .from("grok_bot_moderation_events")
    .insert({
      bot_id: botId,
      bot_slug: before.slug,
      action: "unlist",
      actor_id: viewer.id,
      source: "web",
      reason: REMOVED_BY_OWNER,
      before: {
        status: before.status,
        category: before.category,
        review_note: before.review_note,
      },
      after,
    });
  // Submitting it again depends on this entry, so a failed write is an error.
  if (logError) throw logError;
  expireListings("bots");
  revalidatePath("/");
  revalidatePath("/my-bots");
  revalidatePath(`/bots/${before.slug}`);
  return { ok: true, changed: 1 };
}

export type RefreshResult =
  | { ok: true; outcome: RefreshOutcome }
  | { ok: false; error: "signed_out" | "invalid" | "not_found" };

/**
 * Brings one of the member's own listed bots up to date with its card on
 * x.ai (name, description, avatar). See refreshBot for what each outcome
 * means; a changed card is reviewed before it's shown.
 */
export async function refreshMyBot(botId: string): Promise<RefreshResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  if (!z.string().uuid().safeParse(botId).success)
    return { ok: false, error: "invalid" };
  const admin = await createAdminClient();
  const { data: own } = await admin
    .from("grok_bots")
    .select("id")
    .eq("id", botId)
    .eq("owner_id", viewer.id)
    .eq("status", "listed")
    .maybeSingle();
  if (!own) return { ok: false, error: "not_found" };
  return { ok: true, outcome: await refreshBot(botId, { id: viewer.id }) };
}

export type RefreshAppResult =
  | { ok: true; outcome: RefreshAppOutcome }
  | { ok: false; error: "signed_out" | "invalid" };

/**
 * Reads one of the member's own listed apps from its repository or server
 * again. See refreshApp for what each outcome means.
 */
export async function refreshMyApp(appId: string): Promise<RefreshAppResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  if (!z.string().uuid().safeParse(appId).success)
    return { ok: false, error: "invalid" };
  return { ok: true, outcome: await refreshApp(appId, viewer.id) };
}

export type EditAppResult =
  | { ok: true; outcome: EditAppOutcome }
  | { ok: false; error: "signed_out" | "invalid" };

/** Saves the member's changes to one of their own listed apps (see editApp). */
export async function editMyApp(
  appId: string,
  input: EditAppInput,
): Promise<EditAppResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  if (!z.string().uuid().safeParse(appId).success)
    return { ok: false, error: "invalid" };
  return { ok: true, outcome: await editApp(appId, viewer.id, input) };
}

export type ClaimAppResult =
  | { ok: true; outcome: ClaimOutcome }
  | { ok: false; error: "signed_out" | "invalid" | "rate_limited" };

/**
 * Claims an app nobody owns for the member, when their GitHub account owns
 * its repository or its maker has published a file naming them (see
 * claimApp). Each try reads GitHub or the app's host, so tries are limited.
 */
export async function claimMyApp(appId: string): Promise<ClaimAppResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  if (!z.string().uuid().safeParse(appId).success)
    return { ok: false, error: "invalid" };
  if (!(await submitLimit(viewer.id)).success)
    return { ok: false, error: "rate_limited" };
  return {
    ok: true,
    outcome: await claimApp(appId, { id: viewer.id, github: viewer.github }),
  };
}

export type UpdateDisplayNameResult =
  | { ok: true; name: string }
  | { ok: false; error: "signed_out" | "invalid" };

const displayNameSchema = z.string().trim().min(2).max(50);

/**
 * Updates the signed-in member's profile display name (`public.users.name`),
 * which is shown on their public profile and any bots or apps credited to it.
 */
export async function updateDisplayName(
  rawName: string,
): Promise<UpdateDisplayNameResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  const parsed = displayNameSchema.safeParse(rawName);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const name = parsed.data;
  if (name === viewer.name) return { ok: true, name };

  const admin = await createAdminClient();
  const { error } = await admin
    .from("users")
    .update({ name })
    .eq("id", viewer.id);
  if (error) throw error;

  expireListings("profiles");
  expireListings("bots");
  expireListings("apps");
  revalidatePath("/");
  revalidatePath("/my-bots");
  if (viewer.slug) revalidatePath(creatorPath(viewer.slug));
  if (viewer.account?.startsWith("@")) {
    revalidatePath(creatorPath(viewer.account.slice(1)));
  }
  return { ok: true, name };
}

type OwnBot = {
  id: string;
  slug: string;
  share_id: string;
  creator_name: string | null;
  creator_image: string | null;
  creator_x_handle: string | null;
};

/**
 * Sets the name the member's listed and pending bots are credited to:
 *
 * - "profile": their directory profile (the name and photo they sign in
 *   with), dropping the name copied from each bot's share card, which is
 *   often the full name on their x.ai account;
 * - "card": the share card's name again, read back from x.ai.
 */
export async function creditMyBots(
  to: "profile" | "card",
): Promise<MineResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed_out" };
  if (to !== "profile" && to !== "card") return { ok: false, error: "invalid" };
  const admin = await createAdminClient();
  const { data, error } = await admin
    .from("grok_bots")
    .select("id, slug, share_id, creator_name, creator_image, creator_x_handle")
    .eq("owner_id", viewer.id)
    .in("status", ["pending", "listed"])
    .order("id")
    .limit(100);
  if (error) throw error;
  const bots = (data ?? []) as OwnBot[];

  let changed = 0;
  const log = async (bot: OwnBot, after: Partial<OwnBot>) => {
    const { error: updateError } = await admin
      .from("grok_bots")
      .update(after)
      .eq("id", bot.id)
      .eq("owner_id", viewer.id);
    if (updateError) throw updateError;
    const { error: logError } = await admin
      .from("grok_bot_moderation_events")
      .insert({
        bot_id: bot.id,
        bot_slug: bot.slug,
        action: "edit",
        actor_id: viewer.id,
        source: "web",
        reason: CREDIT_CHANGED,
        before: { creator_name: bot.creator_name },
        after: { creator_name: after.creator_name ?? null },
      });
    // Later submissions read the choice from this entry.
    if (logError) throw logError;
    changed++;
  };

  if (to === "profile") {
    for (const bot of bots.filter((b) => b.creator_name)) {
      await log(bot, {
        creator_name: null,
        creator_image: null,
        creator_x_handle: null,
      });
    }
  } else {
    // One at a time: each asks x.ai for the bot's card.
    for (const bot of bots.filter((b) => !b.creator_name)) {
      const lookup = await getPublicTemplate(bot.share_id);
      if (lookup.status !== "ok") continue;
      const author = await cardAuthor(lookup.template, viewer);
      if (!author) continue;
      await log(bot, {
        creator_name: author.name,
        creator_image: author.image,
        creator_x_handle: author.xHandle,
      });
    }
  }
  if (changed > 0) {
    expireListings("bots");
    revalidatePath("/");
    revalidatePath("/my-bots");
    for (const bot of bots) revalidatePath(`/bots/${bot.slug}`);
  }
  return { ok: true, changed };
}
