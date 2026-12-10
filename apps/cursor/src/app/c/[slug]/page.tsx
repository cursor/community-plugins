import type { Metadata } from "next";
import { Suspense } from "react";
import { Company } from "@/components/company";
import { CompanySkeleton } from "@/components/company/company-skeleton";
import { getCompanyProfile } from "@/data/queries";
import { decodeRouteParam } from "@/lib/user-slug";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;

  const { data } = await getCompanyProfile(decodeRouteParam(slug));

  if (!data) {
    return {
      title: "Company not found",
      robots: { index: false },
    };
  }

  const title = `${data.name}'s Profile | Grok Build Directory`;
  return {
    // The root layout's title template adds the site name.
    title: `${data.name}'s Profile`,
    alternates: {
      canonical: `/c/${encodeURIComponent(data.slug)}`,
    },
    openGraph: { title },
    twitter: { title },
  };
}

/**
 * `params` is awaited inside the Suspense boundary so the page chrome and
 * skeleton prerender into the static shell while the company profile streams.
 */
async function CompanyLoader({ params }: { params: Params }) {
  const { slug } = await params;
  return <Company slug={decodeRouteParam(slug)} />;
}

export default function Page({ params }: { params: Params }) {
  return (
    <div className="page-shell max-w-4xl min-h-screen pb-32 pt-24 md:pt-32">
      <Suspense fallback={<CompanySkeleton />}>
        <CompanyLoader params={params} />
      </Suspense>
    </div>
  );
}
