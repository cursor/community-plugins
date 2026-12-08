import Link from "next/link";
import { OfficialBadge } from "@/components/plugins/official-badge";
import { PluginIconFallback } from "@/components/plugins/plugin-icon";
import { VerifiedBadge } from "@/components/plugins/verified-badge";
import { Button } from "@/components/ui/button";
import type { RelatedPlugin } from "@/data/related";
import { collectionJsonLd, serializeJsonLd } from "@/lib/json-ld";
import {
  CATEGORY_BROWSE_PAGES,
  COMPONENT_BROWSE_PAGES,
} from "@/lib/plugins/browse";
import { cn, formatCount } from "@/lib/utils";

export function BrowsePluginsPage({
  title,
  description,
  path,
  activeHref,
  total,
  items,
}: {
  title: string;
  description: string;
  path: string;
  activeHref: string;
  total: number;
  items: RelatedPlugin[];
}) {
  return (
    <div className="page-shell min-h-screen pb-24 pt-24 md:pt-28">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: serialized with < escaped
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            collectionJsonLd({ name: title, description, path, items }),
          ),
        }}
      />

      <div className="mb-12">
        <Link
          href="/"
          className="page-eyebrow transition-colors hover:text-foreground"
        >
          Plugins
        </Link>

        <div className="mt-4 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div>
            <h1 className="marketing-page-title text-foreground">{title}</h1>
            <p className="mt-4 max-w-[40rem] text-[18px] leading-[1.6] text-muted-foreground">
              {description}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Button asChild>
                <Link href="/plugins/new">Submit a plugin</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/">Browse all plugins</Link>
              </Button>
            </div>
          </div>

          <p className="text-[16px] leading-[1.6] text-muted-foreground lg:pt-2">
            <span className="text-foreground">
              {formatCount(total)} {total === 1 ? "plugin" : "plugins"}
            </span>{" "}
            ranked by all-time installs.
          </p>
        </div>
      </div>

      <nav aria-label="Browse by type" className="mb-4 flex flex-wrap gap-1.5">
        {COMPONENT_BROWSE_PAGES.map((entry) => (
          <Link
            key={entry.slug}
            href={entry.href}
            aria-current={activeHref === entry.href ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
              activeHref === entry.href
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {entry.label}
          </Link>
        ))}
      </nav>

      <nav
        aria-label="Browse by category"
        className="mb-10 flex flex-wrap gap-1.5"
      >
        {CATEGORY_BROWSE_PAGES.map((entry) => (
          <Link
            key={entry.slug}
            href={entry.href}
            aria-current={activeHref === entry.href ? "page" : undefined}
            className={cn(
              "inline-flex h-7 items-center rounded-full border border-border px-3 text-xs transition-colors",
              activeHref === entry.href
                ? "border-foreground bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {entry.label}
          </Link>
        ))}
      </nav>

      {items.length > 0 ? (
        <>
          <div className="mb-1.5 grid grid-cols-1 gap-x-12 text-right text-xs text-text-tertiary lg:grid-cols-2">
            <span className="hidden lg:block" aria-hidden="true">
              All-time installs
            </span>
            <span>All-time installs</span>
          </div>

          <div className="grid grid-cols-1 gap-x-12 gap-y-0.5 lg:grid-cols-2">
            {items.map((item, i) => (
              <Link
                key={item.slug}
                href={`/plugins/${item.slug}`}
                className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent"
              >
                <span className="w-6 shrink-0 text-right text-xs tabular-nums text-text-tertiary">
                  {i + 1}
                </span>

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

                <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {formatCount(item.installCount)}
                </span>
              </Link>
            ))}
          </div>

          {total > items.length ? (
            <div className="mt-10 text-center">
              <Button asChild variant="outline">
                <Link href="/">
                  Search all {formatCount(total)} on the directory
                </Link>
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="py-12 text-center text-sm text-muted-foreground">
          No plugins in this section yet.
        </div>
      )}
    </div>
  );
}
