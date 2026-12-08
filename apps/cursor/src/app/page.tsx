import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { Startpage } from "@/components/startpage";
import { getLeaderboardSnapshot } from "@/data/leaderboard";
import { getTotalUsers } from "@/data/queries";
import { homeJsonLd, serializeJsonLd } from "@/lib/json-ld";
import { LEADERBOARD_CHUNK, pickInitialItems } from "@/lib/plugins/leaderboard";

export const metadata: Metadata = {
  title: "Grok Build Directory - Plugins for Grok Build",
  description: "Discover plugins built by the Grok Build community.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Grok Build Directory - Plugins for Grok Build",
    description: "Discover plugins built by the Grok Build community.",
  },
  twitter: {
    title: "Grok Build Directory - Plugins for Grok Build",
    description: "Discover plugins built by the Grok Build community.",
  },
};

/**
 * The entire page is cached (stale-while-revalidate): served from the static
 * shell, refreshed in the background hourly, and expired immediately when
 * actions invalidate the `plugins`/`users` tags (installs, stars, plugin
 * mutations). The `?q=` search filter is client-only state (see
 * `nuqs-static-adapter`), so nothing here defers to request time. The
 * hourly background revalidation also covers pg_cron snapshot drift in the
 * install-velocity leaderboard (20260514_plugin_install_snapshots).
 *
 * The page is sent with only the first rows of each tab. Sending every
 * plugin made it 7 MB; the browser fetches the rest from
 * `/api/plugins/listing` when someone searches or scrolls past those rows.
 */
export default async function Page() {
  "use cache";
  cacheLife("hours");
  cacheTag("plugins", "users");

  const [{ data: totalUsers }, snapshot] = await Promise.all([
    getTotalUsers(),
    getLeaderboardSnapshot(),
  ]);

  return (
    <div className="min-h-screen w-full">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static site JSON-LD
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd()) }}
      />
      <div className="w-full">
        <Startpage
          initialItems={pickInitialItems(
            snapshot.items,
            snapshot.generatedAt,
            LEADERBOARD_CHUNK,
          )}
          totalPlugins={snapshot.items.length}
          totalUsers={totalUsers?.count ?? 0}
          generatedAt={snapshot.generatedAt}
        />
      </div>
    </div>
  );
}
