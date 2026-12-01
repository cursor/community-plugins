import { unstable_isUnrecognizedActionError } from "next/navigation";

// A deploy gives every server action a new name. A page that was open before
// the deploy still posts the old names, and the server answers that it does
// not know them (409). Only a page loaded from the new deploy can post
// again, so the way out is to reload. These helpers are for the browser.

/** What to say when a reload could not be done for the person. */
export const STALE_PAGE_MESSAGE =
  "This page is out of date because the site was updated. Reload the page and try again.";

/** Whether a form post failed because this page is older than the site. */
export function isStalePageError(error: unknown): boolean {
  return unstable_isUnrecognizedActionError(error);
}

const RELOADED_AT = "stale-page-reloaded-at";
// A page that is still out of date this soon after a reload will not be
// fixed by another one.
const RELOAD_AGAIN_AFTER_MS = 2 * 60 * 1000;

/**
 * Reloads the page to load the new site. Returns false, without reloading,
 * when that was already done a moment ago, or when the browser gives no
 * way to remember it.
 */
export function reloadForNewSite(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT));
    if (last && Date.now() - last < RELOAD_AGAIN_AFTER_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
