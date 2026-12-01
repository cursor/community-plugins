import { getLeaderboardSnapshot } from "@/data/leaderboard";

/**
 * Every plugin on the homepage leaderboard. The page is sent with only the
 * first rows of each tab and fetches this when someone searches or scrolls
 * past them.
 *
 * It reads nothing but cached data, so it is prerendered and refreshed along
 * with the `plugins` tag, the same as the pages.
 */
export async function GET() {
  return Response.json(await getLeaderboardSnapshot());
}
