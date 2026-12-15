import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  getFlaggedPlugins,
  getPendingPlugins,
  getStuckScans,
} from "@/data/queries";
import { isAdmin } from "@/utils/admin";
import { getSession } from "@/utils/supabase/auth";
import { AdminPluginsTabs } from "./admin-plugins-tabs";

export const metadata: Metadata = {
  title: "Review Plugins | Admin",
  robots: { index: false },
};

/**
 * Admin-gated, intentionally uncached: the session read and moderation-queue
 * queries run per request and stream inside the page's Suspense boundary.
 */
async function AdminPluginsContent() {
  const session = await getSession();

  if (!session || !(await isAdmin(session.user.id))) {
    redirect("/");
  }

  const [{ data: flagged }, { data: stuck }, { data: pending }] =
    await Promise.all([
      getFlaggedPlugins(),
      getStuckScans(),
      getPendingPlugins(),
    ]);

  return (
    <AdminPluginsTabs
      flagged={flagged ?? []}
      stuck={stuck ?? []}
      pending={pending ?? []}
    />
  );
}

export default function AdminPluginsPage() {
  return (
    <div className="min-h-screen px-6 pt-24 md:pt-32 pb-32">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-10">
          <h1 className="marketing-page-title mb-3">Review Plugins</h1>
          <p className="marketing-copy text-muted-foreground">
            Plugin moderation queue. Review submissions the security scanner
            flagged, fix scans that didn&apos;t complete, and browse hidden
            plugins.
          </p>
        </div>

        <Suspense fallback={null}>
          <AdminPluginsContent />
        </Suspense>
      </div>
    </div>
  );
}
