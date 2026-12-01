"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import {
  isSignInError,
  SERVICE_ERROR_PARAMS,
  SIGN_IN_ERROR_MESSAGES,
  signInErrorFrom,
} from "@/lib/sign-in-errors";

/** On the sign-in page: why the last attempt failed, above the buttons. */
export function SignInErrorNotice() {
  const error = useSearchParams().get("error");
  if (!isSignInError(error)) return null;

  const { title, detail } = SIGN_IN_ERROR_MESSAGES[error];

  return (
    <div
      role="alert"
      className="mb-8 rounded-xl border border-border bg-muted/40 px-4 py-3 text-left"
    >
      <p className="text-sm font-medium text-foreground">{title}</p>
      {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
    </div>
  );
}

/**
 * On every page. A failed sign-in normally comes back through
 * /auth/callback, which sends the visitor to the sign-in page. When the
 * sign-in service does not accept the address it was asked to return to, it
 * sends the failure to the site's own address instead, on whatever page that
 * is. This says what happened there and takes the service's parameters out
 * of the address.
 */
export function SignInErrorToast() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const inQuery = signInErrorFrom(url.searchParams);
    const inFragment = signInErrorFrom(new URLSearchParams(url.hash.slice(1)));
    const error = inQuery ?? inFragment;
    if (!error) return;

    if (inQuery) {
      for (const name of SERVICE_ERROR_PARAMS) url.searchParams.delete(name);
    }
    if (inFragment) url.hash = "";
    window.history.replaceState(null, "", url);

    // The sign-in page already says it, above its buttons.
    if (
      url.pathname === "/login" &&
      isSignInError(url.searchParams.get("error"))
    ) {
      return;
    }

    const { title, detail } = SIGN_IN_ERROR_MESSAGES[error];
    toast.error(title, { description: detail, duration: 15_000 });
  }, []);

  return null;
}
