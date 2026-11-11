"use client";

import { signIn } from "next-auth/react";

/** Starts Google OAuth with a full browser redirect. */
export async function signInWithGoogle(callbackUrl = "/") {
  await signIn("google", { callbackUrl, redirect: true });
}
