import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { JoinCTA } from "@/components/join-cta";
import { GlobalModals } from "@/components/modals/global-modals";
import { ScrollToTop } from "@/components/scroll-to-top";
import { SignInErrorToast } from "@/components/sign-in-error";
import { Toaster } from "@/components/ui/sonner";
import { NuqsAdapter } from "@/lib/nuqs-static-adapter";
import { cn } from "@/lib/utils";
import { cursorGothic } from "@/styles/fonts";

export const metadata: Metadata = {
  title: {
    default: "Grok Build Directory",
    template: "%s | Grok Build Directory",
  },
  description:
    "Discover plugins, MCP servers, rules, and resources for Grok Build. Join thousands of developers.",
  icons: [
    {
      rel: "icon",
      url: "/favicon.svg",
    },
  ],
  metadataBase: new URL("https://grok-build.directory"),
  openGraph: {
    title: "Grok Build Directory",
    description:
      "Discover plugins, MCP servers, rules, and resources for Grok Build.",
    url: "https://grok-build.directory",
    siteName: "Grok Build Directory",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Grok Build Directory",
    description:
      "Discover plugins, MCP servers, rules, and resources for Grok Build.",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f8f6" },
    { media: "(prefers-color-scheme: dark)", color: "#131211" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        `${cursorGothic.variable}`,
        "whitespace-pre-line antialiased",
      )}
    >
      <body className="bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <NuqsAdapter>
            {/* Reads the pathname (runtime data); renders nothing visual. */}
            <Suspense fallback={null}>
              <ScrollToTop />
            </Suspense>
            <Header />
            {children}
            <JoinCTA />
            <Footer />

            <Toaster />
            <SignInErrorToast />
            <GlobalModals />
          </NuqsAdapter>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
