"use client";

import { SignInButtons } from "./sign-in-buttons";

export function Login({ redirectTo }: { redirectTo?: string }) {
  return (
    <div>
      <h1 className="text-xl font-medium tracking-tight">Join the community</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Sign in to submit plugins, star your favorites, and connect with
        thousands of developers building with Grok Build.
      </p>

      <div className="mt-8">
        <SignInButtons redirectTo={redirectTo} />
      </div>

      {/* A different way in can be a different, empty account: see
          lib/sign-in-methods.ts. */}
      <p className="mt-4 text-xs text-muted-foreground">
        Already a member? Sign in the way you did before.
      </p>
    </div>
  );
}
