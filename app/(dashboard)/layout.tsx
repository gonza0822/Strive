import type { ReactNode } from "react";
import { auth } from "@/auth";
import { AppShell } from "@/components/layout/AppShell";
import { appContent } from "@/lib/content/app";

/** Logged-in shell: sidebar, breadcrumb and the current section. */
export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const name = session?.user?.name || session?.user?.email || appContent.appName;
  const email = session?.user?.email ?? "";

  return <AppShell name={name} email={email}>{children}</AppShell>;
}
