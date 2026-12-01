"use client";

import type { PluginComponent } from "@directories/plugins/types";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { AddToCursorOrCopy } from "./add-to-cursor-or-copy";

export function RulesSection({
  rules,
  expandedRule,
  setExpandedRule,
  onInstall,
  installable,
}: {
  rules: PluginComponent[];
  expandedRule: string | null;
  setExpandedRule: (slug: string | null) => void;
  onInstall: () => void;
  installable: boolean;
}) {
  return (
    <div className="divide-y divide-border">
      {rules.map((rule) => {
        const isExpanded = expandedRule === rule.slug;

        return (
          <div key={rule.slug} className="py-3.5 first:pt-0">
            <div className="flex min-h-8 items-center justify-between gap-4">
              <button
                type="button"
                className="flex min-w-0 items-center gap-2 text-left"
                aria-expanded={isExpanded}
                onClick={() => setExpandedRule(isExpanded ? null : rule.slug)}
              >
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform",
                    isExpanded && "rotate-180",
                  )}
                />
                <span className="truncate text-[15px] leading-6">
                  {rule.name}
                </span>
              </button>
              {installable && (
                <AddToCursorOrCopy
                  kind="rule"
                  slug={rule.slug}
                  content={rule.content ?? ""}
                  onInstall={onInstall}
                />
              )}
            </div>

            {isExpanded && (
              <div className="mt-3 max-h-96 overflow-y-auto rounded-xl border border-border bg-editor p-4 font-mono text-xs leading-6 text-muted-foreground">
                <code className="block whitespace-pre-wrap">
                  {rule.content}
                </code>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
