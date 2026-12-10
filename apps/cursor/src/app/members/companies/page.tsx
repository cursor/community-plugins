import type { Metadata } from "next";
import { MembersPageContent } from "@/components/members/members-page-content";

export const metadata: Metadata = {
  title: "Companies",
  description: "Companies building with Grok Build.",
  alternates: {
    canonical: "/members/companies",
  },
  openGraph: {
    title: "Companies | Grok Build Directory",
    description: "Companies building with Grok Build.",
  },
  twitter: {
    title: "Companies | Grok Build Directory",
    description: "Companies building with Grok Build.",
  },
};

export default function Page() {
  return <MembersPageContent tab="companies" />;
}
