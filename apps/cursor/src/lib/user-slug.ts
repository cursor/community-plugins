/**
 * Helpers for user profile slugs and route params.
 *
 * Pure module (no server-only deps) so forms, links, pages, and server actions
 * share the exact same encoding, decoding, validation, and cache-tag rules.
 */

export const MAX_USER_SLUG_LENGTH = 60;

/**
 * URL-safe ASCII username pattern: starts with an ASCII alphanumeric character
 * and contains only ASCII letters, digits, hyphens, underscores, or dots
 * (no spaces, slashes, or non-ASCII characters).
 */
export const USER_SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,59}$/;

/**
 * Safely decode a dynamic route segment. In Next.js 16 App Router,
 * `generateMetadata` receives decoded params while Page Server Components
 * receive percent-encoded params (e.g. `"Tr%E1%BA%A7n%20T%E1%BA%A5n%20Ph%C3%A1t"`).
 */
export function decodeRouteParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function userProfilePath(
  slug: string,
  subpage?: "following" | "followers" | "settings",
): string {
  const base = `/u/${encodeURIComponent(slug)}`;
  return subpage ? `${base}/${subpage}` : base;
}

/**
 * ASCII-safe cache tag for a single user profile. Matches `user-${slug}`
 * verbatim for ordinary ASCII slugs while safely encoding legacy slugs with
 * spaces or non-ASCII characters.
 */
export function userCacheTag(slug: string): string {
  return `user-${encodeURIComponent(slug)}`;
}

export function isValidUserSlug(slug: string): boolean {
  return USER_SLUG_PATTERN.test(slug);
}

/**
 * Transliterate a display name or legacy slug into a URL-safe ASCII slug
 * (e.g. `"Trần Tấn Phát"` -> `"tran-tan-phat"`).
 */
export function suggestAsciiUserSlug(value: string): string {
  return value
    .replace(/[đĐ]/g, "d")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, MAX_USER_SLUG_LENGTH)
    .replace(/[-_]+$/g, "");
}
