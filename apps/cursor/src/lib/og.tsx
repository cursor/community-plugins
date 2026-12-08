import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

export { formatCount } from "@/lib/utils";

export const OG = {
  width: 1200,
  height: 630,
  bg: "#131211",
  text: "#fcfcfc",
  textSecondary: "rgba(252, 252, 252, 0.7)",
  textTertiary: "rgba(252, 252, 252, 0.48)",
  brand: "#f54e00",
  border: "rgba(252, 252, 252, 0.08)",
  cardBg: "#181716",
};

const OG_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

function ogSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "https://grok-build.directory";
}

/**
 * Satori requires absolute http(s) image URLs. Plugin logos are sometimes stored
 * as site-relative paths (e.g. `assets/logo.png`).
 */
function resolveOgImageUrl(src: string | null | undefined): string | null {
  const trimmed = src?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Fall through — treat as a path relative to the site origin.
  }

  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return new URL(path, ogSiteOrigin()).toString();
}

// A logo larger than this isn't worth holding up a share card for.
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 5_000;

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
 * Whether Satori can size this SVG: its `<svg>` tag needs a `viewBox`, or a
 * `width` and `height` in plain numbers. Without them it throws.
 */
function drawableSvg(text: string): boolean {
  const tag = text.match(/<svg[^>]*>/i)?.[0];
  if (!tag) return false;
  const viewBox = tag.match(/viewBox=['"]([^'"]+)['"]/)?.[1];
  if (viewBox) {
    const numbers = viewBox.split(/[, ]/).filter(Boolean).map(Number);
    if (numbers.length === 4 && numbers.every(Number.isFinite)) return true;
  }
  return (
    /width=['"](\d*\.?\d+)['"]/.test(tag) &&
    /height=['"](\d*\.?\d+)['"]/.test(tag)
  );
}

/**
 * A logo or photo as a data URI Satori can draw, or null when it can't be
 * drawn, so the card shows its fallback instead of an empty box.
 *
 * Logos come from anywhere: submitted URLs, site icons, uploads. Left to
 * fetch one itself, Satori draws nothing (and logs an error) for a type it
 * doesn't know (an icon file, AVIF, an error page), for an SVG served without
 * the SVG content type, and for an SVG with any non-Latin character in it.
 * Reading the bytes here covers the last two and lets us tell in advance.
 */
export async function loadOgImage(
  src: string | null | undefined,
): Promise<string | null> {
  const url = resolveOgImageUrl(src);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;

    const type =
      rasterType(bytes) ??
      (drawableSvg(bytes.toString("utf8")) ? "image/svg+xml" : null);
    return type ? `data:${type};base64,${bytes.toString("base64")}` : null;
  } catch {
    return null;
  }
}

export async function loadFonts() {
  const [regular, bold] = await Promise.all([
    readFile(
      join(process.cwd(), "public/assets/fonts/CursorGothic-Regular.ttf"),
    ),
    readFile(join(process.cwd(), "public/assets/fonts/CursorGothic-Bold.ttf")),
  ]);
  return [
    { name: "CursorGothic", data: regular, weight: 400 as const },
    { name: "CursorGothic", data: bold, weight: 700 as const },
  ];
}

export function CursorIcon({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="80 60 350 395"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="m415.035 156.35-151.503-87.4695c-4.865-2.8094-10.868-2.8094-15.733 0l-151.4969 87.4695c-4.0897 2.362-6.6146 6.729-6.6146 11.459v176.383c0 4.73 2.5249 9.097 6.6146 11.458l151.5039 87.47c4.865 2.809 10.868 2.809 15.733 0l151.504-87.47c4.089-2.361 6.614-6.728 6.614-11.458v-176.383c0-4.73-2.525-9.097-6.614-11.459zm-9.516 18.528-146.255 253.32c-.988 1.707-3.599 1.01-3.599-.967v-165.872c0-3.314-1.771-6.379-4.644-8.044l-143.645-82.932c-1.707-.988-1.01-3.599.968-3.599h292.509c4.154 0 6.75 4.503 4.673 8.101h-.007z"
        fill="#fcfcfc"
      />
    </svg>
  );
}

export function LogoLockup({ height = 24 }: { height?: number }) {
  const aspect = 1576 / 172;
  const w = Math.round(height * aspect);
  return (
    <svg
      width={w}
      height={height}
      viewBox="0 0 1576 172"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M74.8529 171.111C73.443 171.111 72.4176 170.726 71.3922 170.213L2.8198 130.608C1.02538 129.583 0 127.788 0 125.481V45.6295C0 43.3224 1.02538 41.528 2.8198 40.5026L71.3922 0.897205C72.4176 0.384506 73.443 0 74.8529 0C76.2628 0 77.2882 0.384506 78.3136 0.897205L146.886 40.5026C148.68 41.528 149.706 43.3224 149.706 45.6295V125.481C149.706 127.788 148.68 129.583 146.886 130.608L78.3136 170.213C77.2882 170.726 76.2628 171.111 74.8529 171.111ZM74.8529 163.164C75.6219 163.164 76.2628 162.779 76.6473 162.139L140.862 50.8846C141.375 50.1155 141.759 49.3465 141.759 48.5775C141.759 46.9112 140.734 45.8858 138.939 45.8858H9.74113C8.58757 45.8858 7.69037 46.7831 7.69037 47.9366C7.69037 48.7057 8.07488 49.3465 8.84392 49.8592L69.3415 84.8504C72.2894 86.773 72.674 87.542 72.8021 91.1308V161.113C72.8021 162.267 73.6993 163.164 74.8529 163.164ZM203.968 87.6698C203.968 57.6774 224.347 41.9121 251.135 41.9121H289.715V58.8309H252.289C236.139 58.8309 223.706 68.0593 223.706 87.6698C223.706 107.28 236.139 116.509 252.289 116.509H271.899V96.2574H246.008V80.1076H289.972V133.427H249.854C223.066 133.427 203.968 117.662 203.968 87.6698ZM359.391 41.9121C376.566 41.9121 387.973 50.6279 387.973 67.803C387.973 78.0568 382.205 85.8754 374.387 89.2079V89.4642C382.59 90.6178 386.691 96.5137 386.82 104.46L387.204 133.427H368.235L367.85 107.665C367.722 101.897 364.261 98.3081 357.468 98.3081H325.809V133.427H306.84V41.9121H359.391ZM357.084 82.5429C364.261 82.5429 368.875 78.3132 368.875 70.4946C368.875 62.6761 364.646 58.3182 356.827 58.3182H325.809V82.5429H357.084ZM399.857 87.6698C399.857 58.8309 418.699 40.374 447.41 40.374C476.12 40.374 494.193 58.8309 494.193 87.6698C494.193 116.509 475.351 134.966 446.641 134.966C417.93 134.966 399.857 116.509 399.857 87.6698ZM447.025 118.303C463.303 118.303 474.582 107.024 474.582 87.6698C474.582 68.3157 463.303 57.0365 447.025 57.0365C430.747 57.0365 419.468 68.3157 419.468 87.6698C419.468 107.024 430.747 118.303 447.025 118.303ZM508.486 133.427V41.9121H527.456V79.8513H537.582L570.522 41.9121H593.337L593.593 42.1685L552.962 87.2853L594.747 133.171L594.49 133.427H569.625L536.684 96.001H527.456V133.427H508.486ZM633.529 133.427V41.9121H684.798C700.692 41.9121 713.381 48.3207 713.381 66.2649C713.381 77.0314 707.998 83.1837 701.717 86.1317V86.3881C709.023 89.336 714.791 95.1038 714.791 108.306C714.791 123.174 703.255 133.427 686.08 133.427H633.529ZM684.927 117.021C692.489 117.021 696.078 112.407 696.078 105.87C696.078 99.4617 692.489 94.8475 685.183 94.8475H651.986V117.021H684.927ZM683.773 79.2104C691.207 79.2104 694.796 75.3652 694.796 68.8284C694.796 62.1634 691.207 58.3182 683.389 58.3182H651.986V79.2104H683.773ZM729.016 101.641V41.9121H747.985V97.7954C747.985 111.766 754.394 118.303 769.39 118.303C784.386 118.303 790.795 111.766 790.795 97.7954V41.9121H809.764V101.769C809.764 122.148 796.947 134.966 769.39 134.966C741.833 134.966 729.016 121.892 729.016 101.641ZM827.918 133.427V41.9121H846.888V133.427H827.918ZM865.844 133.427V41.9121H884.941V117.021H934.544V133.427H865.844ZM985.954 133.427H945.451V41.9121H984.672C1011.46 41.9121 1030.56 57.6774 1030.56 87.6698C1030.56 117.662 1012.87 133.427 985.954 133.427ZM964.164 117.021H983.647C999.668 117.021 1010.82 107.537 1010.82 87.6698C1010.82 67.803 999.668 58.3182 983.647 58.3182H964.164V117.021ZM1081.583 133.427L1081.583 41.912L1110.806 41.912Q1130.673 41.912 1142.273 53.255Q1153.872 64.599 1153.872 87.670Q1153.872 110.741 1142.273 122.084Q1130.673 133.427 1110.806 133.427L1081.583 133.427M1109.653 122.661Q1124.649 122.661 1132.916 113.945Q1141.183 105.229 1141.183 87.670Q1141.183 70.110 1132.916 61.394Q1124.649 52.679 1109.653 52.679L1094.144 52.679L1094.144 122.661L1109.653 122.661M1165.408 133.427L1165.408 64.855L1177.584 64.855L1177.584 133.427L1165.408 133.427M1164.895 54.986L1164.895 41.912L1177.969 41.912L1177.969 54.986L1164.895 54.986M1192.580 133.427L1192.580 75.365L1192.324 64.855L1204.500 64.855L1204.628 75.493L1205.013 75.493Q1206.295 70.751 1211.037 67.162Q1215.779 63.573 1222.829 63.573L1225.905 63.573L1225.905 74.468L1220.522 74.468Q1212.960 74.468 1208.794 79.979Q1204.628 85.491 1204.628 95.232L1204.628 133.427L1192.580 133.427M1259.742 134.965Q1244.105 134.965 1235.902 125.865Q1227.699 116.765 1227.699 99.077Q1227.699 87.541 1231.801 79.467Q1235.902 71.392 1243.208 67.354Q1250.514 63.317 1260.127 63.317Q1290.504 63.317 1290.504 100.230L1290.504 101.640L1239.363 101.640Q1240.004 113.432 1245.195 119.520Q1250.386 125.609 1259.999 125.609Q1266.792 125.609 1271.534 122.276Q1276.277 118.944 1277.558 112.663L1289.350 112.663Q1287.812 123.430 1279.737 129.197Q1271.662 134.965 1259.742 134.965M1239.748 92.540L1278.456 92.540Q1277.430 82.671 1272.752 77.544Q1268.074 72.417 1259.742 72.417Q1251.411 72.417 1246.220 77.672Q1241.029 82.927 1239.748 92.540M1329.724 134.965Q1314.087 134.965 1305.820 125.609Q1297.553 116.252 1297.553 99.077Q1297.553 82.030 1306.205 72.673Q1314.856 63.317 1330.365 63.317Q1343.183 63.317 1350.681 69.405Q1358.179 75.493 1358.820 85.362L1346.771 85.362Q1345.746 79.338 1341.260 76.070Q1336.774 72.802 1329.981 72.802Q1319.983 72.802 1314.792 79.723Q1309.601 86.644 1309.601 99.077Q1309.601 111.510 1314.792 118.495Q1319.983 125.480 1329.981 125.480Q1336.774 125.480 1341.516 122.148Q1346.259 118.815 1347.284 112.150L1359.332 112.150Q1357.794 123.045 1349.655 129.005Q1341.516 134.965 1329.724 134.965M1387.658 133.427Q1379.968 133.427 1376.379 130.415Q1372.790 127.403 1372.790 119.072L1372.790 73.699L1363.306 73.699L1363.306 64.855L1372.790 64.855L1372.790 48.449L1384.710 48.449L1384.710 64.855L1397.143 64.855L1397.143 73.699L1384.710 73.699L1384.710 117.918Q1384.710 120.994 1385.928 122.468Q1387.146 123.942 1389.965 123.942L1396.502 123.942L1396.502 133.427L1387.658 133.427M1434.313 134.965Q1419.060 134.965 1410.601 125.544Q1402.142 116.124 1402.142 99.077Q1402.142 82.030 1410.601 72.673Q1419.060 63.317 1434.313 63.317Q1449.565 63.317 1457.897 72.673Q1466.228 82.030 1466.228 99.077Q1466.228 116.124 1457.897 125.544Q1449.565 134.965 1434.313 134.965M1434.313 125.480Q1443.926 125.480 1449.053 118.431Q1454.180 111.381 1454.180 99.077Q1454.180 86.772 1449.053 79.787Q1443.926 72.802 1434.313 72.802Q1424.572 72.802 1419.381 79.787Q1414.190 86.772 1414.190 99.077Q1414.190 111.381 1419.381 118.431Q1424.572 125.480 1434.313 125.480M1477.379 133.427L1477.379 75.365L1477.122 64.855L1489.299 64.855L1489.427 75.493L1489.811 75.493Q1491.093 70.751 1495.836 67.162Q1500.578 63.573 1507.627 63.573L1510.703 63.573L1510.703 74.468L1505.320 74.468Q1497.758 74.468 1493.592 79.979Q1489.427 85.491 1489.427 95.232L1489.427 133.427L1477.379 133.427M1518.009 156.370L1518.009 146.885L1524.418 146.885Q1530.442 146.885 1533.134 144.834Q1535.825 142.784 1537.491 137.657L1538.517 134.837L1511.729 64.855L1524.931 64.855L1536.210 96.898Q1540.439 108.946 1543.644 121.379L1544.156 121.379Q1547.361 108.946 1551.590 96.898L1562.870 64.855L1575.559 64.855L1547.233 142.399Q1544.413 150.089 1540.055 153.230Q1535.697 156.370 1526.853 156.370"
        fill={OG.textSecondary}
      />
    </svg>
  );
}

export function OGLayout({ children }: { children: ReactElement }) {
  return (
    <div
      style={{
        width: OG.width,
        height: OG.height,
        display: "flex",
        flexDirection: "column",
        backgroundColor: OG.bg,
        fontFamily: "CursorGothic, sans-serif",
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "60px 80px 0",
        }}
      >
        {children}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 48px",
          height: 80,
          borderTop: `1px solid ${OG.border}`,
        }}
      >
        <LogoLockup height={22} />
        <span
          style={{
            color: OG.textTertiary,
            fontSize: 18,
            letterSpacing: "0.01em",
          }}
        >
          grok-build.directory
        </span>
      </div>
    </div>
  );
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
 * Renders an OG element tree to PNG bytes.
 *
 * With Cache Components, OG routes cache the *bytes* (serializable) rather
 * than the `ImageResponse` (a Response, not serializable). Call this inside a
 * `"use cache"` scope — build the JSX in the same scope, since React elements
 * must not cross a cache boundary as introspected arguments.
 *
 * If Satori rejects a dynamic font (notably Noto Sans Arabic's GSUB table),
 * retry with the crashing script stripped instead of returning 500.
 */
export async function renderOGBytes(
  element: ReactElement,
): Promise<Uint8Array> {
  const fonts = await loadFonts();
  const draw = async (tree: ReactElement) => {
    const image = new ImageResponse(tree, {
      width: OG.width,
      height: OG.height,
      fonts,
    });
    return new Uint8Array(await image.arrayBuffer());
  };

  try {
    return await draw(element);
  } catch (err) {
    console.warn(
      "[og] Satori render failed; retrying without unsupported scripts:",
      err instanceof Error ? err.message : String(err),
    );
  }

  try {
    return await draw(
      stripText(element, (t) => stripPattern(t, ARABIC_RE)) as ReactElement,
    );
  } catch {
    return await draw(
      stripText(element, (t) => stripPattern(t, NON_ASCII_RE)) as ReactElement,
    );
  }
}

export function ogResponse(bytes: Uint8Array) {
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": OG_CACHE_CONTROL,
    },
  });
}

/**
 * Cached static listing card, keyed by (title, subtitle). `max` lifetime:
 * the copy only changes with a deploy, and the build id rotates cache keys.
 */
export async function renderListingOGBytes(title: string, subtitle: string) {
  "use cache";
  cacheLife("max");
  return renderOGBytes(
    <OGLayout>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            display: "flex",
            fontSize: 64,
            fontWeight: 700,
            color: OG.text,
            letterSpacing: "-0.03em",
            lineHeight: 1,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 28,
            color: OG.textSecondary,
            lineHeight: 1.4,
            maxWidth: 800,
          }}
        >
          {subtitle}
        </div>
      </div>
    </OGLayout>,
  );
}
