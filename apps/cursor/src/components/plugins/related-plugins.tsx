import Link from "next/link";
import { OfficialBadge } from "@/components/plugins/official-badge";
import { PluginIconFallback } from "@/components/plugins/plugin-icon";
import { VerifiedBadge } from "@/components/plugins/verified-badge";
import type { RelatedPlugin } from "@/data/related";
import { formatCount } from "@/lib/utils";

function RelatedRow({ item }: { item: RelatedPlugin }) {
  return (
    <Link
      href={`/plugins/${item.slug}`}
      className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent"
    >
      {item.logo ? (
        <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-border bg-card">
          {/* biome-ignore lint/performance/noImgElement: plugin logos come from arbitrary hosts */}
          <img
            src={item.logo}
            alt={item.name}
            width={36}
            height={36}
            loading="lazy"
            className="size-full object-cover"
          />
        </span>
      ) : (
        <PluginIconFallback size={36} />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-foreground">
            {item.name}
          </span>
          {item.verified ? <VerifiedBadge size="sm" /> : null}
          {item.official ? <OfficialBadge size="sm" /> : null}
        </div>
        {item.description ? (
          <p className="truncate text-[13px] text-muted-foreground">
            {item.description}
          </p>
        ) : null}
      </div>

      {item.installCount > 0 ? (
        <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          {formatCount(item.installCount)}
        </span>
      ) : null}
    </Link>
  );
}

export function RelatedPluginsSection({
  heading,
  viewAllHref,
  items,
}: {
  heading: string;
  viewAllHref?: string;
  items: RelatedPlugin[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="marked-rule mt-14 pt-6">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-[20px] font-medium leading-7 text-foreground">
          {heading}
        </h2>
        {viewAllHref ? (
          <Link
            href={viewAllHref}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            View all
          </Link>
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-x-12 gap-y-0.5 lg:grid-cols-2">
        {items.map((item) => (
          <RelatedRow key={item.slug} item={item} />
        ))}
      </div>
    </section>
  );
}
