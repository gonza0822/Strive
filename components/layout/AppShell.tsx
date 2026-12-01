"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { shellContent } from "@/lib/content/shell";
import { BrandLockup } from "@/components/layout/BrandLockup";
import { DesktopDownload } from "@/components/layout/DesktopDownload";
import { Icon } from "@/components/layout/Icon";
import { cn } from "@/lib/utils/cn";

interface AppShellProps {
  name: string;
  email: string;
  children: ReactNode;
}

const links = [
  { href: "/", label: shellContent.inicio, icon: "house" as const },
  { href: "/objetivos", label: shellContent.objetivos, icon: "flag" as const },
];

/** Marks Inicio only on the root, and Objetivos on every objective route. */
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Current page name for the top breadcrumb. */
function crumbLabel(pathname: string) {
  if (pathname.startsWith("/objetivos/nuevo")) return "Objetivos / Nuevo objetivo";
  if (/^\/objetivos\/[^/]+\/editar/.test(pathname)) return "Objetivos / Editar";
  if (/^\/objetivos\/[^/]+/.test(pathname)) return "Objetivos / Plan";
  if (pathname.startsWith("/objetivos")) return shellContent.objetivos;
  return shellContent.inicio;
}

/** Logged-in frame: side navigation, breadcrumb and the account. */
export function AppShell({ name, email, children }: AppShellProps) {
  const pathname = usePathname();
  const initial = name.trim().charAt(0).toUpperCase() || "S";
  const accountLine = email && email !== name ? email : shellContent.accountKind;

  /** Ends the session and leaves for the login screen in one navigation. */
  function leave() {
    void signOut({ redirect: false }).then(() => {
      window.location.assign("/login");
    });
  }

  return (
    <div className="flex min-h-svh w-full bg-background">
      <aside className="sticky top-0 hidden h-svh w-[232px] shrink-0 flex-col justify-between border-r border-border bg-surface px-6 py-8 lg:flex">
        <div className="flex flex-col gap-10">
          <BrandLockup />
          <nav aria-label={shellContent.navLabel}>
            <p className="text-[10px] font-bold tracking-[0.08em] text-faint uppercase">
              {shellContent.spaceLabel}
            </p>
            <ul className="mt-2.5 flex flex-col gap-2.5">
              {links.map((link) => {
                const active = isActive(pathname, link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-[46px] cursor-pointer items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-200",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
                        active
                          ? "bg-wash font-normal text-cta"
                          : "font-medium text-muted hover:bg-background hover:text-ink",
                      )}
                    >
                      <Icon name={link.icon} className="h-5 w-5" />
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
        <div className="flex flex-col gap-5">
          <DesktopDownload className="w-full" />
          <div className="rounded-xl bg-background p-4">
            <Icon name="route" className="h-5 w-5 text-cta" />
            <p className="mt-2.5 text-[13px] leading-5 font-semibold text-ink">
              {shellContent.reminder}
            </p>
          </div>
          <div className="flex flex-col gap-3 border-t border-border pt-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-wash text-[13px] font-bold text-cta">
                {initial}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-ink">{name}</span>
                <span className="block truncate text-[11px] text-muted">{accountLine}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={leave}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-border text-sm font-medium text-ink transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
            >
              <Icon name="logout" className="h-4 w-4" />
              {shellContent.logout}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-2 border-b border-border bg-surface px-4 sm:h-20 sm:gap-3 sm:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="shrink-0 lg:hidden">
              <BrandLockup compact />
            </div>
            <nav aria-label={shellContent.navLabel} className="flex items-center gap-1 lg:hidden">
              {links.map((link) => {
                const active = isActive(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "cursor-pointer rounded-md px-2 py-1 text-sm font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
                      active ? "text-cta" : "text-muted hover:text-ink",
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <p className="hidden min-w-0 items-center gap-3 text-[13px] lg:flex">
              <span className="text-muted">{shellContent.crumbRoot}</span>
              <Icon name="chevronRight" className="h-3.5 w-3.5 text-faint" />
              <span className="truncate font-semibold text-ink">{crumbLabel(pathname)}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <DesktopDownload iconOnly className="lg:hidden" />
            <p className="hidden items-center gap-2 text-xs text-muted xl:flex">
              <Icon name="lock" className="h-3.5 w-3.5" />
              {shellContent.pace}
            </p>
            <button
              type="button"
              onClick={leave}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-muted hover:bg-background hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta lg:hidden"
            >
              <Icon name="logout" className="h-4 w-4" />
              <span className="max-sm:sr-only">{shellContent.logout}</span>
            </button>
          </div>
        </header>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
