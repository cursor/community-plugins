import { listListedBots, toBotListItem } from "@/data/bots";
import { CACHE_ON } from "@/lib/data-cache";

/**
 * Every listed bot as list rows, for the Bots tab's search, filters, other
 * sorts and "Show more". The home page arrives with only the first rows; the
 * browser fetches this once it needs the rest. Cached at the edge in
 * production, so the database sees it at most every few minutes.
 */
export async function GET() {
  const bots = (await listListedBots()).map(toBotListItem);
  return Response.json(bots, {
    headers: {
      "Cache-Control": CACHE_ON
        ? "public, s-maxage=300, stale-while-revalidate=3600, max-age=60"
        : "no-store",
    },
  });
}
