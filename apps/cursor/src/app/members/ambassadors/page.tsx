import type { Metadata } from "next";
import { MembersPageContent } from "@/components/members/members-page-content";

export const metadata: Metadata = {
  title: "Ambassadors | Grok Build Directory",
  description:
    "Cursor Ambassadors helping the community build with Grok Build.",
  openGraph: {
    title: "Ambassadors | Grok Build Directory",
    description:
      "Cursor Ambassadors helping the community build with Grok Build.",
  },
  twitter: {
    title: "Ambassadors | Grok Build Directory",
    description:
      "Cursor Ambassadors helping the community build with Grok Build.",
  },
};

export default function Page() {
  return <MembersPageContent tab="ambassadors" />;
}
