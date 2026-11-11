"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { authContent } from "@/lib/content/auth";
import { signInWithGoogle } from "@/features/auth/lib/signInWithGoogle";
import {
  validateRegisterFields,
  type RegisterFieldErrors,
} from "@/features/auth/lib/validateAuthFields";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";

interface RegisterFormProps {
  googleEnabled: boolean;
}

export function RegisterForm({ googleEnabled }: RegisterFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [loading, setLoading] = useState(false);

  /** Registers after custom field validation (no native browser UI). */
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    const nextErrors = validateRegisterFields({ name, email, password });
    if (nextErrors) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    if (!response.ok) {
      setLoading(false);
      const data = (await response.json()) as { error?: string };
      if (data.error === "EMAIL_IN_USE") {
        setFieldErrors({ email: authContent.errors.emailInUse });
        return;
      }
      setFieldErrors({
        password:
          data.error === "DB_UNAVAILABLE"
            ? authContent.errors.dbUnavailable
            : authContent.errors.generic,
      });
      return;
    }

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      setLoading(false);
      setFieldErrors({ password: authContent.errors.generic });
      return;
    }

    window.location.assign("/");
  }

  return (
    <div className="space-y-5">
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={authContent.name}
          type="text"
          autoComplete="name"
          value={name}
          error={fieldErrors.name}
          onChange={(event) => {
            setName(event.target.value);
            if (fieldErrors.name) {
              setFieldErrors((current) => ({ ...current, name: undefined }));
            }
          }}
        />
        <Input
          label={authContent.email}
          type="email"
          autoComplete="email"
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
          autoComplete="new-password"
          value={password}
          error={fieldErrors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (fieldErrors.password) {
              setFieldErrors((current) => ({ ...current, password: undefined }));
            }
          }}
        />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "..." : authContent.registerButton}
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
            className="w-full"
            onClick={() => void signInWithGoogle("/")}
          >
            {authContent.googleButton}
          </Button>
        </>
      ) : null}
    </div>
  );
}
