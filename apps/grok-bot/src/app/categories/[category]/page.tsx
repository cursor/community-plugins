import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotRow } from "@/components/bot-row";
import { firstBotsPage } from "@/data/bots";
import { CATEGORIES, categoryLabel, isCategoryId } from "@/lib/categories";
import { formatAddCount } from "@/lib/format";
import { collectionJsonLd, serializeJsonLd } from "@/lib/json-ld";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  if (!isCategoryId(category)) return { title: "Category not found" };

  const label = categoryLabel(category);
  const title = `${label} Bots`;
  const description = `Trending ${label.toLowerCase()} bots from the Grok Bot community. Add a bot to Grok Bot in one click.`;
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
    alternates: { canonical: `/categories/${category}` },
  };
}

export default async function BotCategoryPage({ params }: Props) {
  const { category } = await params;
  if (!isCategoryId(category)) notFound();

  const label = categoryLabel(category);
  const { bots, total } = await firstBotsPage({ limit: 60, category });
  const title = `${label} bots`;
  const description = `Community Grok Bots for ${label.toLowerCase()}, ranked by recent adds.`;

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
              path: `/categories/${category}`,
              parent: { name: "Bots", path: "/" },
              items: bots.map((b) => ({
                name: b.name,
                path: `/bots/${b.slug}`,
              })),
            }),
          ),
        }}
      />

      <Link href="/" className="back">
        ‹ All bots
      </Link>
      <h1 className="page-title">{title}</h1>
      <p className="lede">{description}</p>

      <nav className="chips cats" aria-label="Bot categories">
        <Link href="/" className="chip">
          All
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.id}
            href={`/categories/${c.id}`}
            className={`chip${c.id === category ? " on" : ""}`}
            aria-current={c.id === category ? "page" : undefined}
          >
            {c.label}
          </Link>
        ))}
      </nav>

      <div className="section" data-testid="category-bots">
        <div className="section-head">
          <h2>
            Trending in {label}{" "}
            <span className="muted section-count">{total}</span>
          </h2>
          <Link
            href={`/?category=${category}`}
            className="muted"
            style={{ fontSize: 14 }}
          >
            Search &amp; sort all
          </Link>
        </div>
        {bots.length > 0 ? (
          <>
            {bots.map((bot, i) => (
              <BotRow
                key={bot.id}
                bot={bot}
                rank={i + 1}
                metric={formatAddCount(bot.installs)}
              />
            ))}
            {total > bots.length && (
              <Link
                href={`/?category=${category}`}
                className="btn btn-gray show-more"
              >
                Browse all {total} {label.toLowerCase()} bots
              </Link>
            )}
          </>
        ) : (
          <p className="muted">No bots in {label} yet.</p>
        )}
      </div>
    </div>
  );
}
