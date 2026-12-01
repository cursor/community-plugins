// Photos on pbs.twimg.com, and X's own picture for accounts without a photo
// on abs.twimg.com.
const X_PHOTO_HOSTS = ["https://pbs.twimg.com/", "https://abs.twimg.com/"];

/**
 * X hands out profile photos as a 48px thumbnail ("…_normal.jpg"), and that
 * is what a sign-in with X saves. Shown any larger, the thumbnail is visibly
 * soft. The same photo at 400px is one suffix away, so this asks for that
 * one. Photos from other hosts are returned as they are. The Grok Bot
 * Directory does the same (apps/grok-bot/src/lib/x-photo.ts).
 */
export function sharpXPhoto(src: string): string {
  if (!X_PHOTO_HOSTS.some((host) => src.startsWith(host))) return src;
  return src.replace(/_(normal|bigger|mini)(\.[a-z]+)$/i, "_400x400$2");
}
