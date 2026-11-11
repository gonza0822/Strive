"use client";

import { signOut } from "next-auth/react";
import { authContent } from "@/lib/content/auth";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

interface LogoutButtonProps {
  className?: string;
  size?: "sm" | "md";
}

/** Ends the Auth.js session and returns to login. */
export function LogoutButton({ className, size = "md" }: LogoutButtonProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      size={size}
      className={cn(className)}
      onClick={() => void signOut({ callbackUrl: "/login" })}
    >
      {authContent.logout}
    </Button>
  );
}
