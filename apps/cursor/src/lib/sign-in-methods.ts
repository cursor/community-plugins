import type { NextResponse } from "next/server";

/**
 * The ways to sign in, in the order the sign-in panel shows them. The first
 * is the preferred one and gets the filled button.
 */
export const SIGN_IN_METHODS = ["x", "github", "google"] as const;
export type SignInMethod = (typeof SIGN_IN_METHODS)[number];

export const SIGN_IN_METHOD_NAME: Record<SignInMethod, string> = {
  x: "X",
  github: "GitHub",
  google: "Google",
};

// Remembers how this browser last signed in, so the sign-in panel can mark
// that button "Last used". Two ways in lead to the same account only when
// both vouch for the same email address. Otherwise a member who comes back
// another way lands in a new, empty account, so it helps to show which way
// was theirs.
const COOKIE = "last_sign_in";

export function parseSignInMethod(
  value: string | null | undefined,
): SignInMethod | null {
  return SIGN_IN_METHODS.find((method) => method === value) ?? null;
}

/** On the server, once a sign-in has completed: remember how it was done. */
export function rememberSignIn(response: NextResponse, method: SignInMethod) {
  response.cookies.set(COOKIE, method, {
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    // Read in the browser: the sign-in panel is also shown in dialogs and on
    // pages the server renders once for everyone.
    httpOnly: false,
  });
  return response;
}

/** In the browser: how this browser last signed in, if it has. */
export function readLastSignIn(): SignInMethod | null {
  if (typeof document === "undefined") return null;
  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${COOKIE}=`));
  return parseSignInMethod(entry?.slice(COOKIE.length + 1));
}
