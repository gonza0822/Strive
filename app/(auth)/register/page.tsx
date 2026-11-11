import { authContent } from "@/lib/content/auth";

export const metadata = {
  title: `${authContent.registerHeading} · ${authContent.brand}`,
  description: authContent.registerLead,
  robots: { index: false, follow: false },
};

/** Metadata route — visible UI is AuthExperience in the auth layout. */
export default function RegisterPage() {
  return null;
}
