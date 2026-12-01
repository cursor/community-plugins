"use client";

import type {
  ComponentType,
  PluginComponent,
} from "@directories/plugins/types";
import { AddToCursorOrCopy } from "./add-to-cursor-or-copy";
import { CopyButton } from "./copy-button";

export function GenericComponentSection({
  components,
  type,
  onInstall,
  installable,
}: {
  components: PluginComponent[];
  type: ComponentType;
  onInstall: () => void;
  installable: boolean;
}) {
  return (
    <div className="divide-y divide-border">
      {components.map((comp) => (
        <div key={comp.slug} className="space-y-2 py-3.5 first:pt-0">
          <div className="flex min-h-8 items-center justify-between gap-4">
            <h3 className="min-w-0 truncate text-[15px] leading-6">
              {comp.name}
            </h3>
            {installable &&
              comp.content &&
              (type === "command" ? (
                <AddToCursorOrCopy
                  kind="command"
                  slug={comp.slug}
                  content={comp.content}
                  onInstall={onInstall}
                />
              ) : (
                <CopyButton text={comp.content} onCopy={onInstall} />
              ))}
          </div>
          {comp.description && (
            <p className="max-w-[44rem] text-[13px] leading-5 text-muted-foreground">
              {comp.description}
            </p>
          )}
          {comp.content && (
            <div className="max-h-64 overflow-y-auto rounded-xl border border-border bg-editor p-4 font-mono text-xs leading-6 text-muted-foreground">
              <code className="block whitespace-pre-wrap">{comp.content}</code>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
