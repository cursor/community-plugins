"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { GrokBuildMark } from "@/components/grok-build-mark";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/lib/utils";

const MARKETPLACE_URL = "https://grok.com/marketplace/plugins";
const DOWNLOAD_URL = "https://grok.com/product/download#build";
const ANNOUNCEMENT_URL = "https://grok.com/news/cursor-is-now-grok-build";

const linkClass = "border-b border-dashed border-input text-foreground";

/**
 * The homepage's opening, laid out like grok.com's product pages: where the
 * official plugins are, the headline with its actions on the left, and the
 * numbers beside it.
 */
export function HeroTitle({
  totalUsers,
  totalPlugins,
}: {
  totalUsers: number;
  totalPlugins: number;
}) {
  return (
    <div className="mb-14 md:mb-20">
      <p className="page-eyebrow mb-5">
        Official plugins are in the{" "}
        <a
          href={MARKETPLACE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-foreground hover:underline"
        >
          Marketplace
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      </p>

      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]">
        <div>
          <h1 className="marketing-hero-title max-w-[14em] text-balance text-foreground">
            Extend Grok Build with community plugins.
          </h1>

          <p className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
            <GrokBuildMark className="h-3.5 w-auto shrink-0" />
            <span>
              Cursor is now Grok Build.{" "}
              <a
                href={ANNOUNCEMENT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground hover:underline"
              >
                Read more
              </a>
            </span>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Button asChild>
              <Link href="/plugins/new">Submit a plugin</Link>
            </Button>
            <Button asChild variant="outline">
              <a href={DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">
                Get Grok Build
              </a>
            </Button>
          </div>
        </div>

        <p className="text-[18px] leading-[1.65] text-muted-foreground lg:pt-2">
          <span className="text-foreground">
            {formatCount(totalPlugins)}+ plugins from{" "}
            <Link href="/members" className={linkClass}>
              {formatCount(totalUsers)}+ developers
            </Link>
            .
          </span>{" "}
          MCP servers, skills, rules and more, ranked by what&rsquo;s trending.
        </p>
      </div>
    </div>
  );
}
