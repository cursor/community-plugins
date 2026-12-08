import { colorFor, initials } from "@/components/member-avatar";
import { getApp } from "@/data/apps";
import {
  appCategoryLabel,
  creditedPublisher,
  primaryAppCategory,
} from "@/lib/app-categories";
import { dataUri, fetchOgImage, OG_SIZE, renderOgImage } from "@/lib/og";

export const alt = "An app for Grok Bot on Grok Bot Directory";
export const size = OG_SIZE;
export const contentType = "image/png";

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

// The app's logo with its card.
export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const app = await getApp((await params).slug);
  const lockup = await dataUri("brand/lockup-black.svg", "image/svg+xml");
  const logo = await fetchOgImage(app?.logo ?? null);
  const name = app?.name ?? "App not found";
  const category = app ? primaryAppCategory(app.categories) : null;
  return renderOgImage(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#fff",
        padding: "56px 72px",
        alignItems: "center",
        gap: 72,
      }}
    >
      <div
        style={{
          width: 320,
          height: 320,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 72,
          overflow: "hidden",
          background: logo ? "#f0f0f0" : colorFor(name),
          color: "#fff",
          fontSize: 120,
        }}
      >
        {logo ? (
          // biome-ignore lint/performance/noImgElement: ImageResponse renders plain img
          <img src={logo} width={320} height={320} alt="" />
        ) : (
          initials(name)
        )}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "100%",
          flex: 1,
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: ImageResponse renders plain img */}
        <img src={lockup} height={34} alt="" style={{ width: 181 }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 64,
              lineHeight: 1.05,
              letterSpacing: -1.5,
              color: "#0a0a0a",
            }}
          >
            {clip(name, 40)}
          </div>
          {app && (
            <div
              style={{
                marginTop: 20,
                fontSize: 28,
                lineHeight: 1.4,
                color: "#525252",
              }}
            >
              {clip(app.description, 150)}
            </div>
          )}
          {app && (
            <div style={{ marginTop: 24, fontSize: 24, color: "#737373" }}>
              {[
                creditedPublisher(app) && `by ${creditedPublisher(app)}`,
                app.marketplaceId ? "Official app" : "Community app",
                category && appCategoryLabel(category),
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
        </div>
        <div style={{ fontSize: 24, color: "#0a0a0a" }}>grok-bot.directory</div>
      </div>
    </div>,
  );
}
