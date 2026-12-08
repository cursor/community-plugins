import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppRow } from "@/components/app-row";
import { firstAppsPage } from "@/data/apps";
import {
  APP_CATEGORIES,
  appCategoryBySlug,
  appCategorySlug,
} from "@/lib/app-categories";
import { formatAddCount } from "@/lib/format";
import { collectionJsonLd, serializeJsonLd } from "@/lib/json-ld";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = appCategoryBySlug((await params).category);
  if (!entry) return { title: "Category not found" };

  const slug = appCategorySlug(entry.id);
  const title = `${entry.label} Apps for Grok Bot`;
  const description = `Official and community ${entry.label.toLowerCase()} apps for Grok Bot — ${entry.hint}.`;
  return {
    title,
    description,
    openGraph: {
      type: "website",
      title: `${title} · Grok Bot Directory`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · Grok Bot Directory`,
      description,
    },
    alternates: { canonical: `/apps/categories/${slug}` },
  };
}

export default async function AppCategoryPage({ params }: Props) {
  const entry = appCategoryBySlug((await params).category);
  if (!entry) notFound();

  const slug = appCategorySlug(entry.id);
  const { apps, total } = await firstAppsPage({
    limit: 60,
    category: entry.id,
  });
  const title = `${entry.label} apps`;
  const description = `Official and community apps for ${entry.hint}, ranked by recent installs.`;

  return (
    <div className="shell page">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: serialized with < escaped
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            collectionJsonLd({
              name: title,
              description,
              path: `/apps/categories/${slug}`,
              parent: { name: "Apps", path: "/?tab=apps" },
              items: apps.map((a) => ({
                name: a.name,
                path: `/apps/${a.slug}`,
              })),
            }),
          ),
        }}
      />

      <Link href="/?tab=apps" className="back">
        ‹ All apps
      </Link>
      <h1 className="page-title">{title}</h1>
      <p className="lede">{description}</p>

      <nav className="chips cats" aria-label="App categories">
        <Link href="/?tab=apps" className="chip">
          All
        </Link>
        {APP_CATEGORIES.map((c) => {
          const cSlug = appCategorySlug(c.id);
          return (
            <Link
              key={c.id}
              href={`/apps/categories/${cSlug}`}
              className={`chip${c.id === entry.id ? " on" : ""}`}
              aria-current={c.id === entry.id ? "page" : undefined}
            >
              {c.label}
            </Link>
          );
        })}
      </nav>

      <div className="section" data-testid="category-apps">
        <div className="section-head">
          <h2>
            Trending in {entry.label}{" "}
            <span className="muted section-count">{total}</span>
          </h2>
          <Link
            href={`/?tab=apps&category=${entry.id}`}
            className="muted"
            style={{ fontSize: 14 }}
          >
            Search &amp; sort all
          </Link>
        </div>
        {apps.length > 0 ? (
          <>
            {apps.map((app) => (
              <AppRow
                key={app.slug}
                app={app}
                metric={formatAddCount(app.installs)}
              />
            ))}
            {total > apps.length && (
              <Link
                href={`/?tab=apps&category=${entry.id}`}
                className="btn btn-gray show-more"
              >
                Browse all {total} {entry.label.toLowerCase()} apps
              </Link>
            )}
          </>
        ) : (
          <p className="muted">No apps in {entry.label} yet.</p>
        )}
      </div>
    </div>
  );
}
