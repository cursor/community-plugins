import type { Metadata } from "next";
import { Suspense } from "react";
import { Login } from "@/components/login";
import { SignInErrorNotice } from "@/components/sign-in-error";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to Grok Build Directory to submit plugins, star your favorites, and connect with the community.",
  alternates: {
    canonical: "/login",
  },
  robots: {
    index: false,
  },
  openGraph: {
    title: "Sign in | Grok Build Directory",
    description:
      "Sign in to Grok Build Directory to submit plugins, star your favorites, and connect with the community.",
  },
  twitter: {
    title: "Sign in | Grok Build Directory",
    description:
      "Sign in to Grok Build Directory to submit plugins, star your favorites, and connect with the community.",
  },
};

export default function LoginPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <Suspense fallback={null}>
          <SignInErrorNotice />
          <Login />
        </Suspense>
      </div>
    </div>
  );
}
