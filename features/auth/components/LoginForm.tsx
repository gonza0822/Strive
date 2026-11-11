"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { authContent } from "@/lib/content/auth";
import { signInWithGoogle } from "@/features/auth/lib/signInWithGoogle";
import {
  validateLoginFields,
  type LoginFieldErrors,
} from "@/features/auth/lib/validateAuthFields";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/layout/Icon";

interface LoginFormProps {
  googleEnabled: boolean;
}

/** Keeps the post-login path inside this site. */
function internalPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/";
  }
  return value;
}

export function LoginForm({ googleEnabled }: LoginFormProps) {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [loading, setLoading] = useState(false);

  const callbackUrl = internalPath(searchParams.get("callbackUrl") ?? "/");

  /** Submits credentials after custom field validation (no native browser UI). */
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    const nextErrors = validateLoginFields({ email, password });
    if (nextErrors) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      setLoading(false);
      setFieldErrors({ password: authContent.errors.invalidCredentials });
      return;
    }

    window.location.assign(callbackUrl);
  }

  return (
    <div className="space-y-5">
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={authContent.email}
          type="email"
          autoComplete="email"
          placeholder={authContent.emailPlaceholder}
          value={email}
          error={fieldErrors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (fieldErrors.email) {
              setFieldErrors((current) => ({ ...current, email: undefined }));
            }
          }}
        />
        <PasswordInput
          label={authContent.password}
          autoComplete="current-password"
          placeholder={authContent.passwordPlaceholder}
          value={password}
          error={fieldErrors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (fieldErrors.password) {
              setFieldErrors((current) => ({ ...current, password: undefined }));
            }
          }}
        />
        <Button type="submit" className="h-[46px] w-full gap-2 rounded-lg" disabled={loading}>
          <Icon name="arrowRight" className="h-[18px] w-[18px]" />
          {loading ? "..." : authContent.loginButton}
        </Button>
      </form>

      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium tracking-wide text-muted uppercase">
              {authContent.orDivider}
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button
            type="button"
            variant="secondary"
            className="h-12 w-full gap-3 rounded-lg"
            onClick={() => void signInWithGoogle(callbackUrl)}
          >
            <span className="text-xl font-bold text-cta" aria-hidden>
              G
            </span>
            {authContent.googleButton}
          </Button>
        </>
      ) : null}
    </div>
  );
}
