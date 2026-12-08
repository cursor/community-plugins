import { APP_CATEGORIES, type AppCategoryId } from "@directories/plugins/apps";
import type { ComponentType } from "@directories/plugins/types";

export type ComponentBrowseEntry = {
  type: ComponentType;
  slug: string;
  href: string;
  label: string;
  title: string;
  description: string;
};

export const COMPONENT_BROWSE_PAGES: readonly ComponentBrowseEntry[] = [
  {
    type: "mcp_server",
    slug: "mcp-servers",
    href: "/mcp-servers",
    label: "MCP Servers",
    title: "MCP Servers for Grok Build",
    description:
      "Connect Grok Build to APIs, databases, browsers, and external tools with community and official MCP servers.",
  },
  {
    type: "skill",
    slug: "skills",
    href: "/skills",
    label: "Skills",
    title: "Agent Skills for Grok Build",
    description:
      "Reusable workflows, checklists, and domain expertise your Grok Build agents can load on demand.",
  },
  {
    type: "rule",
    slug: "rules",
    href: "/rules",
    label: "Rules",
    title: "Rules for Grok Build",
    description:
      "Framework conventions, coding standards, and project instructions for TypeScript, Next.js, Python, and more.",
  },
  {
    type: "agent",
    slug: "agents",
    href: "/agents",
    label: "Agents",
    title: "Agents for Grok Build",
    description:
      "Specialized subagents for code review, debugging, testing, architecture, and deployment.",
  },
  {
    type: "command",
    slug: "commands",
    href: "/commands",
    label: "Commands",
    title: "Commands for Grok Build",
    description:
      "One-step slash commands and prompt templates to automate recurring development tasks.",
  },
  {
    type: "hook",
    slug: "hooks",
    href: "/hooks",
    label: "Hooks",
    title: "Hooks for Grok Build",
    description:
      "Event hooks that run checks, formatters, and custom automation around agent actions.",
  },
];

export function componentBrowseByType(
  type: ComponentType,
): ComponentBrowseEntry | null {
  return COMPONENT_BROWSE_PAGES.find((entry) => entry.type === type) ?? null;
}

export type CategoryBrowseEntry = {
  id: AppCategoryId;
  slug: string;
  href: string;
  label: string;
  title: string;
  description: string;
};

export function categorySlugFromId(id: AppCategoryId): string {
  return id.toLowerCase().replaceAll("_", "-");
}

export const CATEGORY_BROWSE_PAGES: readonly CategoryBrowseEntry[] =
  APP_CATEGORIES.map((category) => {
    const slug = categorySlugFromId(category.id);
    return {
      id: category.id,
      slug,
      href: `/categories/${slug}`,
      label: category.label,
      title: `${category.label} plugins for Grok Build`,
      description: `Browse ${category.label.toLowerCase()} plugins, MCP servers, skills, and rules for Grok Build — covering ${category.hint}.`,
    };
  });

export function categoryBrowseBySlug(slug: string): CategoryBrowseEntry | null {
  return (
    CATEGORY_BROWSE_PAGES.find((entry) => entry.slug === slug.toLowerCase()) ??
    null
  );
}

export function categoryBrowseById(
  id: AppCategoryId,
): CategoryBrowseEntry | null {
  return CATEGORY_BROWSE_PAGES.find((entry) => entry.id === id) ?? null;
}
