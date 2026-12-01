"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/layout/Icon";
import { appContent } from "@/lib/content/app";
import { cn } from "@/lib/utils/cn";

interface DesktopDownloadProps {
  className?: string;
}

/** Installer for this device. Hidden inside the desktop app and when no link is published. */
export function DesktopDownload({ className }: DesktopDownloadProps) {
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
      className={cn(
        "inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-border text-sm font-medium text-ink transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
        className,
      )}
    >
      <Icon name="download" className="h-4 w-4" />
      {appContent.downloadApp}
    </a>
  );
}
