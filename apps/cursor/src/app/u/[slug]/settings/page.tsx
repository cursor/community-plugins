import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotificationSettings } from "@/components/profile/notification-settings";
import { ProfileTop } from "@/components/profile/profile-top";
import { getUserProfile } from "@/data/queries";
import { decodeRouteParam, userProfilePath } from "@/lib/user-slug";
import { getSession } from "@/utils/supabase/auth";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false },
};

type Params = Promise<{ slug: string }>;

/**
 * Owner-only settings: the session read and owner-scoped (uncached) profile
 * read stream inside the page's Suspense boundary.
 */
async function SettingsContent({ params }: { params: Params }) {
  const { slug } = await params;
  const decoded = decodeRouteParam(slug);

  const session = await getSession();
  const { data } = await getUserProfile(decoded, session?.user?.id);

  if (!data) {
    return (
      <div className="flex justify-center items-center -mt-28 w-full h-screen text-sm text-[#878787]">
        User not found
      </div>
    );
  }

  if (data.id !== session?.user?.id) {
    redirect(userProfilePath(decoded));
  }

  return (
    <div className="w-full">
      <ProfileTop data={data} isOwner={true} />

      <div className="mt-10">
        <h3 className="section-eyebrow">Settings</h3>
        <div className="flex flex-col gap-2 mt-4">
          <NotificationSettings
            data={{
              follow_email: data.follow_email,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function Page({ params }: { params: Params }) {
  return (
    <div className="page-shell max-w-4xl min-h-screen pb-32 pt-24 md:pt-32">
      <Suspense fallback={null}>
        <SettingsContent params={params} />
      </Suspense>
    </div>
  );
}
