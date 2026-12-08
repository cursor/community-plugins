import { APP_CATEGORIES } from "@directories/plugins/apps";

export { APP_CATEGORIES };

const LABELS = new Map<string, string>(
  APP_CATEGORIES.map((c) => [c.id, c.label]),
);

export function appCategoryLabel(id: string): string | null {
  return LABELS.get(id) ?? null;
}

export function appCategorySlug(id: string): string {
  return id.toLowerCase().replaceAll("_", "-");
}

export function appCategoryBySlug(slug: string) {
  const lower = slug.toLowerCase();
  return APP_CATEGORIES.find((c) => appCategorySlug(c.id) === lower) ?? null;
}

/** The app's first category the directory knows, for bylines. */
export function primaryAppCategory(categories: string[]): string | null {
  return categories.find((c) => LABELS.has(c)) ?? null;
}

/** "2 MCP servers · 3 skills" */
export function appContents(mcpServers: number, skills: number): string {
  const parts = [
    mcpServers > 0 && `${mcpServers} MCP server${mcpServers === 1 ? "" : "s"}`,
    skills > 0 && `${skills} skill${skills === 1 ? "" : "s"}`,
  ].filter(Boolean);
  return parts.join(" · ");
}

/**
 * Who to credit an app to, or null when that only repeats the app's name
 * (a company listing its own product).
 */
export function creditedPublisher(app: {
  name: string;
  publisher: string | null;
}): string | null {
  const publisher = app.publisher?.trim();
  if (!publisher) return null;
  return publisher.toLowerCase() === app.name.trim().toLowerCase()
    ? null
    : publisher;
}
