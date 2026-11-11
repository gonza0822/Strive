"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { shellContent } from "@/lib/content/shell";
import { appContent } from "@/lib/content/app";
import { ProfileMenu } from "@/components/layout/ProfileMenu";
import { cn } from "@/lib/utils/cn";

interface AppNavProps {
  name: string;
}

const links = [
  { href: "/", label: shellContent.inicio },
  { href: "/objetivos", label: shellContent.objetivos },
] as const;

/** Marks the current section in the top bar. */
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Top bar: logo, Inicio, Objetivos, and the profile menu. */
export function AppNav({ name }: AppNavProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface">
      <div className="flex items-center gap-2 px-3 py-2 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
        >
          <Image
            src={appContent.logoSrc}
            alt={appContent.logoAlt}
            width={36}
            height={36}
            priority
            className="h-9 w-9 object-contain"
          />
          <span className="text-base font-semibold tracking-tight text-ink">
            {appContent.appName}
          </span>
        </Link>

        <nav aria-label={shellContent.navLabel} className="min-w-0 flex-1">
          <ul className="flex items-center gap-1">
            {links.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex cursor-pointer items-center rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
                      active
                        ? "border-b-2 border-cta font-semibold text-cta"
                        : "border-b-2 border-transparent text-primary/70 hover:text-ink",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <ProfileMenu name={name} />
      </div>
    </header>
  );
}
