import { authContent } from "@/lib/content/auth";

export const metadata = {
  title: `${authContent.loginHeading} · ${authContent.brand}`,
  description: authContent.loginLead,
  robots: { index: false, follow: false },
};

/** Metadata route — visible UI is AuthExperience in the auth layout. */
export default function LoginPage() {
  return null;
}
