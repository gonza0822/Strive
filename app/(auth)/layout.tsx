import type { ReactNode } from "react";
import { AuthExperience } from "@/features/auth/components/AuthExperience";

/** Auth pages sit on Strive paper; UI lives in AuthExperience for flip transitions. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const googleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
  );

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      {/* Pages only contribute metadata; the runway mounts once here. */}
      <div className="sr-only" aria-hidden>
        {children}
      </div>
      <AuthExperience googleEnabled={googleEnabled} />
    </div>
  );
}
