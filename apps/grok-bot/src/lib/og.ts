import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { type Body, type Face, inkForColor } from "@/lib/avatar";

// Open Graph image helpers. Art comes from public/ (bundled into the image
// routes by outputFileTracingIncludes in next.config.mjs).

export const OG_SIZE = { width: 1200, height: 630 };

const OG_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

const PUBLIC = join(process.cwd(), "public");

export async function dataUri(file: string, mime: string): Promise<string> {
  const bytes = await readFile(join(PUBLIC, file));
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

/** A bot's official face, tinted with its light-theme ink, as a data URI. */
export async function botFaceUri(
  body: Body,
  color: string,
  face: Face = "neutral",
): Promise<string> {
  const svg = await readFile(join(PUBLIC, "bots", body, `${face}.svg`), "utf8");
  const [ink] = inkForColor(color);
  const tinted = svg.replace(/fill="rgb\([^)]*\)"/, `fill="${ink}"`);
  return `data:image/svg+xml;base64,${Buffer.from(tinted).toString("base64")}`;
}

export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://grok-bot.directory";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 3_000;

/** The type of a picture Satori can draw, read from its first bytes. */
function rasterType(bytes: Uint8Array): string | null {
  const starts = (signature: (number | null)[]) =>
    signature.every((byte, i) => byte === null || bytes[i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (starts([0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (
    starts([0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42])
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Fetches a remote HTTPS photo or logo and validates its magic bytes and size
 * before handing it to Satori, returning null on anything Satori can't draw.
 */
export async function fetchOgImage(src: string | null): Promise<string | null> {
  if (!src?.startsWith("https://")) return null;
  try {
    const res = await fetch(src, {
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
    const type = rasterType(bytes);
    return type ? `data:${type};base64,${bytes.toString("base64")}` : null;
  } catch {
    return null;
  }
}

// Satori's bundled opentype.js throws (`lookupType: 5 - substFormat: 3 is not
// yet supported`) when @vercel/og fetches Noto Sans Arabic from Google Fonts.
const ARABIC_RE =
  /[\p{Script=Arabic}\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/gu;
const NON_ASCII_RE = /[^\x20-\x7E]+/g;

function stripPattern(text: string, pattern: RegExp): string {
  pattern.lastIndex = 0;
  if (!pattern.test(text)) return text;
  pattern.lastIndex = 0;
  return text
    .replace(pattern, "")
    .replace(/\s*[-–—]+\s*(?=[·|])/g, " ")
    .replace(/\s*[-–—]+\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function stripText(
  node: ReactNode,
  clean: (text: string) => string,
): ReactNode {
  if (typeof node === "string") return clean(node);
  if (Array.isArray(node)) {
    return node.map((child) => stripText(child, clean));
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    if (node.type === "svg") return node;
    const { children } = node.props;
    if (children === undefined) return node;
    return cloneElement(node, undefined, stripText(children, clean));
  }
  return node;
}

/**
 * Renders an OG card to a PNG Response, materializing the bytes so Satori
 * font/OpenType errors are caught and retried with unsupported scripts
 * stripped instead of failing mid-stream with HTTP 500.
 */
export async function renderOgImage(element: ReactElement): Promise<Response> {
  const draw = async (tree: ReactElement) => {
    const image = new ImageResponse(tree, OG_SIZE);
    return new Uint8Array(await image.arrayBuffer());
  };

  let bytes: Uint8Array;
  try {
    bytes = await draw(element);
  } catch (err) {
    console.warn(
      "[og] Satori render failed; retrying without unsupported scripts:",
      err instanceof Error ? err.message : String(err),
    );
    try {
      bytes = await draw(
        stripText(element, (t) => stripPattern(t, ARABIC_RE)) as ReactElement,
      );
    } catch {
      bytes = await draw(
        stripText(element, (t) =>
          stripPattern(t, NON_ASCII_RE),
        ) as ReactElement,
      );
    }
  }

  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": OG_CACHE_CONTROL,
    },
  });
}
