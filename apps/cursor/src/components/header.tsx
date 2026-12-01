"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { MobileMenu } from "./mobile-menu";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import { UserMenu } from "./user-menu";

export const navigationLinks = [
  {
    href: "/",
    label: "Plugins",
    match: (p: string) => p === "/" || p.startsWith("/plugins"),
  },
  {
    href: "/members",
    label: "Members",
    match: (p: string) => p === "/members" || p.startsWith("/members/"),
  },
] as const;

/**
 * Nav links, optionally highlighted for the active route. `usePathname` is
 * runtime data under Cache Components (unknown during the prerender of
 * dynamic routes), so the pathname-aware variant renders behind <Suspense>
 * and this list doubles as its pathname-agnostic fallback.
 */
function NavLinksList({ pathname }: { pathname: string | null }) {
  return (
    <>
      {navigationLinks.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={cn(
            "inline-flex h-8 items-center rounded-full px-3.5 text-sm font-medium transition-colors hover:bg-accent",
            pathname !== null && link.match(pathname)
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {link.label}
        </Link>
      ))}
    </>
  );
}

function ActiveNavLinks() {
  const pathname = usePathname();
  return <NavLinksList pathname={pathname} />;
}

export function Header() {
  return (
    <div className="relative z-30 flex items-center justify-between">
      <div className="fixed inset-x-0 top-0 z-50 bg-background/92 backdrop-blur-xl">
        <div className="mx-auto flex h-[56px] w-full max-w-[1200px] items-center justify-between px-6 text-[15px] sm:px-8 md:h-[60px]">
          <Link href="/" className="flex items-center text-foreground">
            <img
              src="/logo-lockup.svg"
              alt="Grok Build Directory"
              className="h-[18px] w-auto dark:brightness-100 brightness-0"
            />
          </Link>

          <Suspense fallback={null}>
            <MobileMenu />
          </Suspense>

          <div className="hidden items-center gap-1 md:flex">
            <Suspense fallback={<NavLinksList pathname={null} />}>
              <ActiveNavLinks />
            </Suspense>

            <div className="flex min-w-[72px] items-center justify-end">
              {/* Fallback matches UserMenu's own loading skeleton so the
                  static shell shows the same placeholder instead of a gap. */}
              <Suspense fallback={<Skeleton className="size-6 rounded-none" />}>
                <UserMenu />
              </Suspense>
            </div>

            <Link href="/plugins/new" className="ml-2">
              <Button variant="default" className="rounded-full px-4">
                Submit a plugin
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
