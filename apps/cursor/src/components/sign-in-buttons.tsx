"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GithubIcon } from "@/components/icons/github-icon";
import { GoogleIcon } from "@/components/icons/google-icon";
import { XIcon } from "@/components/icons/x-icon";
import {
  readLastSignIn,
  SIGN_IN_METHOD_NAME,
  SIGN_IN_METHODS,
  type SignInMethod,
} from "@/lib/sign-in-methods";
import { createClient } from "@/utils/supabase/client";
import { Button } from "./ui/button";

const ICONS: Record<SignInMethod, typeof XIcon> = {
  x: XIcon,
  github: GithubIcon,
  google: GoogleIcon,
};

/**
 * One button for each way to sign in, the preferred one first and filled.
 * They go through the same sign-in service as the Grok Bot Directory
 * (apps/grok-bot sign-in-buttons.tsx), so a member is the same member on
 * both sites.
 */
export function SignInButtons({ redirectTo }: { redirectTo?: string }) {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? redirectTo ?? "/";
  const [pending, setPending] = useState<SignInMethod | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  // Known only in the browser, so it is read once the panel is showing.
  const [lastUsed, setLastUsed] = useState<SignInMethod | null>(null);

  useEffect(() => {
    setLastUsed(readLastSignIn());

    // The Back button can bring this page back exactly as it was left, with
    // a button still saying "Signing in…" and all of them switched off.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(null);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  async function signIn(method: SignInMethod) {
    setPending(method);
    setUnavailable(false);
    // `via` tells the callback which button started this sign-in.
    const callback = new URLSearchParams({ next, via: method });
    const { error } = await createClient().auth.signInWithOAuth({
      provider: method,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?${callback}`,
      },
    });
    if (error) {
      setUnavailable(true);
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {SIGN_IN_METHODS.map((method, index) => {
        const Icon = ICONS[method];
        return (
          <Button
            key={method}
            variant={index === 0 ? "default" : "outline"}
            className="gap-2"
            disabled={pending !== null}
            onClick={() => signIn(method)}
          >
            <Icon className="size-4" />
            {pending === method
              ? "Signing in…"
              : `Sign in with ${SIGN_IN_METHOD_NAME[method]}`}
            {lastUsed === method && (
              <span className="rounded-full bg-current/15 px-2 py-0.5 text-[11px] leading-tight">
                Last used
              </span>
            )}
          </Button>
        );
      })}
      {unavailable && (
        <p role="alert" className="text-sm text-muted-foreground">
          Sign-in isn’t available right now. Try again in a moment.
        </p>
      )}
    </div>
  );
}
