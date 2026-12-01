import { NextResponse } from "next/server";
import {
  type SignInError,
  signInErrorFrom,
  signInErrorFromExchange,
} from "@/lib/sign-in-errors";
import { parseSignInMethod, rememberSignIn } from "@/lib/sign-in-methods";
import { createClient } from "@/utils/supabase/server";

// `next` comes from the query string and is appended to a base URL, so values
// like `@evil.example` or `//evil.example` would otherwise leave the site.
function safeNextPath(next: string | null, origin: string): string {
  if (!next) return "/";
  try {
    const url = new URL(next, origin);
    if (url.origin !== origin) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

// Behind the platform's proxy the request's own origin is not the address the
// visitor is on; the forwarded host is.
function siteOrigin(request: Request, origin: string): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (process.env.NODE_ENV !== "development" && forwardedHost) {
    return `https://${forwardedHost}`;
  }
  return origin;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), origin);
  const site = siteOrigin(request, origin);
  // Which button started this sign-in (set by SignInButtons).
  const via = parseSignInMethod(searchParams.get("via"));

  let failure: SignInError;

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const response = NextResponse.redirect(`${site}${next}`);
      // The sign-in panel marks this way "Last used" from now on.
      return via ? rememberSignIn(response, via) : response;
    }

    failure = signInErrorFromExchange(error);
    console.warn("Sign-in failed: the code could not be exchanged", {
      shown: failure,
      code: error.code,
      message: error.message,
    });
  } else {
    // The sign-in service sends its own failures here too, as `error`
    // parameters in place of a code.
    failure = signInErrorFrom(searchParams) ?? "failed";
    const serviceCode = searchParams.get("error_code") ?? "";
    console.warn("Sign-in failed before a code was issued", {
      shown: failure,
      // Anyone can write this address, so only something shaped like one of
      // the service's codes goes into the log.
      code: /^[a-z0-9_]{1,60}$/.test(serviceCode) ? serviceCode : undefined,
    });
  }

  // Back to the sign-in page, which says what happened and offers every way
  // in again. It keeps the page the visitor was heading for.
  const login = new URL("/login", site);
  login.searchParams.set("error", failure);
  if (next !== "/") login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}
