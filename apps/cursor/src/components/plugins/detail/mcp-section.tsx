"use client";

import type { PluginComponent } from "@directories/plugins/types";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { CursorDeepLink } from "@/components/cursor-deeplink";
import { ExternalLinkIcon } from "@/components/icons/external-link-icon";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { buildMCPInstallDeepLink } from "./deeplinks";

function resolveMcpConfig(
  content: string | null,
  meta: Record<string, unknown>,
  fallbackName: string,
): { name: string; config: Record<string, unknown> } | null {
  // Try content first, then metadata.config
  let parsed: Record<string, unknown> | null = null;

  if (content) {
    try {
      const value: unknown = JSON.parse(content);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        parsed = value as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  } else {
    const cfg = (meta?.config as Record<string, unknown>) ?? {};
    if (cfg.mcpServers) {
      parsed = { mcpServers: cfg.mcpServers } as Record<string, unknown>;
    }
  }

  if (!parsed) return null;

  // Unwrap mcpServers wrapper if present
  const servers = parsed.mcpServers as Record<string, unknown> | undefined;
  if (servers && typeof servers === "object") {
    const keys = Object.keys(servers);
    if (keys.length > 0) {
      return {
        name: keys[0],
        config: servers[keys[0]] as Record<string, unknown>,
      };
    }
  }

  // Content is already a raw config (no mcpServers wrapper). Ingestion strips
  // the wrapper, so fall back to the component name before the generic default
  // — otherwise every such server installs as literally "server".
  const metaName = typeof meta?.name === "string" ? meta.name.trim() : "";
  return {
    name: metaName || fallbackName.trim() || "server",
    config: parsed,
  };
}

export function McpSection({
  mcps,
  onInstall,
  installable,
  expandedMcp,
  setExpandedMcp,
}: {
  mcps: PluginComponent[];
  onInstall: () => void;
  installable: boolean;
  expandedMcp: string | null;
  setExpandedMcp: (slug: string | null) => void;
}) {
  return (
    <div className="divide-y divide-border">
      {mcps.map((mcp) => {
        const meta = mcp.metadata as Record<string, unknown>;
        const link = meta?.link as string | undefined;
        const mcpLink = meta?.mcp_link as string | undefined;

        let installLink = mcpLink ?? null;
        let configPreview: string | null = null;
        try {
          const resolved = resolveMcpConfig(mcp.content, meta, mcp.name);
          if (resolved) {
            // Show the wrapped form: this is what a user pastes into
            // mcp.json. The bare inner object is not valid there.
            configPreview = JSON.stringify(
              { mcpServers: { [resolved.name]: resolved.config } },
              null,
              2,
            );
            if (!installLink) {
              installLink = buildMCPInstallDeepLink(
                resolved.name,
                JSON.stringify(resolved.config),
              );
            }
          }
        } catch {
          installLink = installLink ?? null;
        }
        if (!configPreview && mcp.content) {
          configPreview = mcp.content;
        }

        const isExpanded = expandedMcp === mcp.slug;
        const canExpand = Boolean(configPreview);

        return (
          <div key={mcp.slug} className="py-3.5 first:pt-0">
            <div className="flex min-h-8 items-center justify-between gap-4">
              <button
                type="button"
                className="flex min-w-0 items-center gap-2 text-left disabled:cursor-default"
                aria-expanded={canExpand ? isExpanded : undefined}
                onClick={() =>
                  canExpand && setExpandedMcp(isExpanded ? null : mcp.slug)
                }
                disabled={!canExpand}
              >
                {canExpand ? (
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform",
                      isExpanded && "rotate-180",
                    )}
                  />
                ) : null}
                <span className="truncate text-[15px] leading-6">
                  {mcp.name}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-3">
                {link && (
                  <Link
                    href={link}
                    className="flex items-center gap-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                    target="_blank"
                  >
                    <span>Source</span>
                    <ExternalLinkIcon />
                  </Link>
                )}
                {installable && installLink ? (
                  <CursorDeepLink
                    mcp_link={installLink}
                    onInstall={onInstall}
                  />
                ) : installable && (configPreview ?? mcp.content) ? (
                  <CopyButton
                    text={configPreview ?? mcp.content ?? ""}
                    onCopy={onInstall}
                  />
                ) : null}
              </div>
            </div>

            {isExpanded && configPreview && (
              <div className="mt-3">
                <p className="mb-2 text-[13px] leading-5 text-muted-foreground">
                  This config will be passed to Grok Build on install, and is
                  what you paste into `mcp.json` to add the server by hand.
                  Inspect `command`, `args`, and `env` before continuing.
                </p>
                <div className="max-h-96 overflow-y-auto rounded-xl border border-border bg-editor p-4 font-mono text-xs leading-6 text-muted-foreground">
                  <code className="block whitespace-pre-wrap">
                    {configPreview}
                  </code>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
