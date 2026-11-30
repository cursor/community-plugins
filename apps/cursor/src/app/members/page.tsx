import type { Metadata } from "next";
import { MembersPageContent } from "@/components/members/members-page-content";

export const metadata: Metadata = {
  title: "Members | Grok Build Directory",
  description:
    "Thousands of developers and companies building with Grok Build.",
  openGraph: {
    title: "Members | Grok Build Directory",
    description:
      "Thousands of developers and companies building with Grok Build.",
  },
  twitter: {
    title: "Members | Grok Build Directory",
    description:
      "Thousands of developers and companies building with Grok Build.",
  },
};

export default function Page() {
  return <MembersPageContent tab="developers" />;
}
