import type { Metadata } from "next";
import { MembersPageContent } from "@/components/members/members-page-content";

export const metadata: Metadata = {
  title: "Ambassadors",
  description: "Build Ambassadors helping the community build with Grok Build.",
  alternates: {
    canonical: "/members/ambassadors",
  },
  openGraph: {
    title: "Ambassadors | Grok Build Directory",
    description:
      "Build Ambassadors helping the community build with Grok Build.",
  },
  twitter: {
    title: "Ambassadors | Grok Build Directory",
    description:
      "Build Ambassadors helping the community build with Grok Build.",
  },
};

export default function Page() {
  return <MembersPageContent tab="ambassadors" />;
}
