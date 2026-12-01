"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/layout/Icon";
import { appContent } from "@/lib/content/app";
import { cn } from "@/lib/utils/cn";

interface DesktopDownloadProps {
  className?: string;
  iconOnly?: boolean;
}

/** Installer for this device. Hidden inside the desktop app and when no link is published. */
export function DesktopDownload({ className, iconOnly = false }: DesktopDownloadProps) {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    if (window.appShell?.isDesktop) {
      setHref(null);
      return;
    }
    const agent = navigator.userAgent;
    const android = process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL;
    const ios = process.env.NEXT_PUBLIC_IOS_DOWNLOAD_URL;
    const desktop = process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL;
    if (/Android/i.test(agent)) {
      setHref(android || null);
      return;
    }
    if (/iPhone|iPad|iPod/i.test(agent)) {
      setHref(ios || null);
      return;
    }
    setHref(desktop || null);
  }, []);

  if (!href) return null;

  return (
    <a
      href={href}
      aria-label={iconOnly ? appContent.downloadApp : undefined}
      className={cn(
        "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-border text-sm font-medium whitespace-nowrap text-ink transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
        iconOnly ? "w-9" : "",
        className,
      )}
    >
      <Icon name="download" className="h-4 w-4" />
      {iconOnly ? <span className="sr-only">{appContent.downloadApp}</span> : appContent.downloadApp}
    </a>
  );
}
