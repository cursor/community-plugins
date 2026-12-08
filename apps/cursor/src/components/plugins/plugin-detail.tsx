"use client";

import { cursorMarketplaceUrl } from "@directories/plugins/apps";
import {
  COMPONENT_TYPE_LABELS,
  COMPONENT_TYPE_LABELS_PLURAL,
  type ComponentType,
  type PluginRow,
} from "@directories/plugins/types";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { trackInstallAction } from "@/actions/track-install";
import { ExternalLinkIcon } from "@/components/icons/external-link-icon";
import { Button } from "@/components/ui/button";
import { cn, formatCount } from "@/lib/utils";
import { createClient } from "@/utils/supabase/client";
import { GenericComponentSection } from "./detail/generic-component-section";
import { McpSection } from "./detail/mcp-section";
import { PluginLogo } from "./detail/plugin-logo";
import { RulesSection } from "./detail/rules-section";
import { ScanStatusBanner } from "./detail/scan-status-banner";
import { OfficialBadge } from "./official-badge";
import { PluginAdminPanel } from "./plugin-admin-panel";
import { PluginOwnerMenu } from "./plugin-owner-menu";
import { StarButton } from "./star-button";
import { VerifiedBadge } from "./verified-badge";
import { VerifyControls } from "./verify-controls";

/**
 * A short name for where the source lives: "owner/repo" on GitHub, and the
 * address without its scheme anywhere else.
 */
function sourceName(repository: string | null): string | null {
  if (!repository) return null;
  try {
    const url = new URL(repository);
    const path = url.pathname.replace(/^\/+|\/+$/g, "").replace(/\.git$/, "");
    if (url.hostname === "github.com" || url.hostname === "www.github.com") {
      const [owner, repo] = path.split("/");
      if (owner && repo) return `${owner}/${repo}`;
    }
    return path ? `${url.hostname}/${path}` : url.hostname;
  } catch {
    return null;
  }
}

/** "Skill" for one, "Skills" for several. */
function kindLabel(type: ComponentType, count: number): string {
  return count === 1
    ? COMPONENT_TYPE_LABELS[type]
    : COMPONENT_TYPE_LABELS_PLURAL[type];
}

/** "59 skills, 2 agents": what a plugin is made of, one entry per kind. */
function partsSummary(counts: [ComponentType, number][]): string {
  return counts
    .map(([type, count]) => {
      const label = kindLabel(type, count);
      // "MCP Servers" reads "MCP servers" inside a sentence; acronyms stay.
      const inSentence = label.replace(/\b[A-Z][a-z]+\b/g, (word) =>
        word.toLowerCase(),
      );
      return `${count} ${inSentence}`;
    })
    .join(", ");
}

/** One fact in the row under the header: a small label over its value. */
function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-[12.5px] leading-5 text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[15px] leading-6 text-foreground">
        {children}
      </dd>
    </div>
  );
}

export function PluginDetailView({
  plugin,
  footer,
}: {
  plugin: PluginRow;
  footer?: React.ReactNode;
}) {
  const [isOwner, setIsOwner] = useState(false);
  const [installCount, setInstallCount] = useState(plugin.install_count);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session && plugin.owner_id === session.user.id) {
        setIsOwner(true);
      }
    });
  }, [plugin.owner_id]);

  const { execute: trackInstall } = useAction(trackInstallAction, {
    onSuccess: ({ data }) => {
      if (data?.tracked) {
        setInstallCount((c) => c + 1);
      } else if (data?.rateLimited) {
        toast("Too many installs right now. Please try again in a bit.");
      }
    },
  });

  const handleInstall = useCallback(() => {
    trackInstall({ pluginId: plugin.id, slug: plugin.slug });
  }, [plugin.id, plugin.slug, trackInstall]);

  const components = plugin.plugin_components ?? [];
  const componentTypes = [...new Set(components.map((c) => c.type))];
  const [activeTab, setActiveTab] = useState<ComponentType>(
    componentTypes[0] ?? "rule",
  );

  const rules = components.filter((c) => c.type === "rule");
  const mcps = components.filter((c) => c.type === "mcp_server");
  const activeComponents = components.filter((c) => c.type === activeTab);

  const [expandedRule, setExpandedRule] = useState<string | null>(
    rules[0]?.slug ?? null,
  );
  const [expandedMcp, setExpandedMcp] = useState<string | null>(
    mcps[0]?.slug ?? null,
  );

  // Component content stays visible for inactive plugins so owners can review;
  // only one-click install is hidden. Imported marketplace plugins have no
  // component configs to install from; they install from the marketplace.
  const imported = plugin.discovery_source === "marketplace";
  const installable = plugin.active === true && !imported;

  const repoName = sourceName(plugin.repository);
  const partsRef = useRef<HTMLElement>(null);
  const showType = (type: ComponentType) => {
    setActiveTab(type);
    // The list of kinds stays in view while a long list scrolls. Switching
    // from deep inside one list starts the next one from its top.
    const section = partsRef.current;
    if (section && section.getBoundingClientRect().top < 0) {
      section.scrollIntoView({ block: "start" });
    }
  };
  const countOf = (type: ComponentType) =>
    components.filter((c) => c.type === type).length;

  return (
    <div className="page-shell min-h-screen pb-24 pt-24 md:pt-28">
      <PluginAdminPanel plugin={plugin} />
      <ScanStatusBanner plugin={plugin} isOwner={isOwner} />
      {isOwner && !plugin.active && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3">
          <span className="text-sm text-muted-foreground">
            This plugin is unpublished and hidden from the directory.
          </span>
        </div>
      )}

      <div>
        <Link
          href="/"
          className="page-eyebrow transition-colors hover:text-foreground"
        >
          Plugins
        </Link>

        <div className="mt-6">
          <PluginLogo logo={plugin.logo} name={plugin.name} size={56} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="marketing-page-title text-foreground">
            {plugin.name}
          </h1>
          {plugin.verified && <VerifiedBadge size="md" />}
          {plugin.marketplace_plugin_id && <OfficialBadge size="md" />}
        </div>

        {plugin.description && (
          <p className="mt-4 max-w-[40rem] text-[18px] leading-[1.6] text-muted-foreground">
            {plugin.description}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          {plugin.marketplace_plugin_id && plugin.active && (
            <Button asChild className="gap-1.5">
              <Link
                href={cursorMarketplaceUrl(plugin.marketplace_plugin_id)}
                target="_blank"
                onClick={handleInstall}
              >
                <span>Install from Grok Build Marketplace</span>
                <ExternalLinkIcon />
              </Link>
            </Button>
          )}
          {plugin.homepage && (
            <Button asChild variant="outline" className="gap-1">
              <Link href={plugin.homepage} target="_blank">
                <span>Homepage</span>
                <ExternalLinkIcon />
              </Link>
            </Button>
          )}
          {plugin.repository && (
            <Button asChild variant="outline" className="gap-1">
              <Link href={plugin.repository} target="_blank">
                <span>Source</span>
                <ExternalLinkIcon />
              </Link>
            </Button>
          )}
          <StarButton
            pluginId={plugin.id}
            slug={plugin.slug}
            starCount={plugin.star_count}
          />
          <VerifyControls plugin={plugin} />
          <PluginOwnerMenu plugin={plugin} />
        </div>
      </div>

      <dl className="marked-rule mt-12 flex flex-wrap gap-x-14 gap-y-5 pt-5">
        {plugin.author_name && (
          <Fact label="Author">
            {plugin.author_url ? (
              <Link
                href={plugin.author_url}
                target="_blank"
                className="border-b border-dashed border-input"
              >
                {plugin.author_name}
              </Link>
            ) : (
              plugin.author_name
            )}
          </Fact>
        )}
        <Fact label="Installs">{formatCount(installCount)}</Fact>
        {componentTypes.length > 0 && (
          <Fact label="Includes">
            {partsSummary(componentTypes.map((type) => [type, countOf(type)]))}
          </Fact>
        )}
        {plugin.repository && repoName && (
          <Fact label="Source">
            <Link
              href={plugin.repository}
              target="_blank"
              className="border-b border-dashed border-input"
            >
              {repoName}
            </Link>
          </Fact>
        )}
      </dl>

      {plugin.keywords.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-1.5">
          {plugin.keywords.map((kw) => (
            <Link
              key={kw}
              href={`/?q=${encodeURIComponent(kw)}`}
              className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {kw}
            </Link>
          ))}
        </div>
      )}

      {components.length > 0 && (
        <section
          ref={partsRef}
          className="marked-rule mt-12 grid scroll-mt-20 gap-x-12 gap-y-6 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
        >
          {componentTypes.length > 1 ? (
            <div className="flex flex-wrap gap-x-6 gap-y-2 lg:sticky lg:top-24 lg:flex-col lg:items-start lg:self-start">
              {componentTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={activeTab === type}
                  className={cn(
                    "text-left text-[18px] leading-8 transition-colors lg:text-[22px]",
                    activeTab === type
                      ? "text-foreground"
                      : "text-text-tertiary hover:text-foreground",
                  )}
                  onClick={() => showType(type)}
                >
                  {kindLabel(type, countOf(type))}
                </button>
              ))}
            </div>
          ) : (
            <h2 className="text-[22px] leading-8 text-foreground lg:sticky lg:top-24 lg:self-start">
              {kindLabel(activeTab, countOf(activeTab))}
            </h2>
          )}

          <div className="min-w-0">
            {activeTab === "rule" && rules.length > 0 && (
              <RulesSection
                rules={rules}
                expandedRule={expandedRule}
                setExpandedRule={setExpandedRule}
                onInstall={handleInstall}
                installable={installable}
              />
            )}

            {activeTab === "mcp_server" && mcps.length > 0 && (
              <McpSection
                mcps={mcps}
                onInstall={handleInstall}
                installable={installable}
                expandedMcp={expandedMcp}
                setExpandedMcp={setExpandedMcp}
              />
            )}

            {activeTab !== "rule" &&
              activeTab !== "mcp_server" &&
              activeComponents.length > 0 && (
                <GenericComponentSection
                  components={activeComponents}
                  type={activeTab}
                  onInstall={handleInstall}
                  installable={installable}
                />
              )}
          </div>
        </section>
      )}

      {footer}
    </div>
  );
}
