import Image from "next/image";
import Link from "next/link";
import { appContent } from "@/lib/content/app";
import { cn } from "@/lib/utils/cn";

interface BrandLockupProps {
  href?: string;
  tone?: "ink" | "onBrand";
  compact?: boolean;
}

/** Logo mark already in the product, plus the word Strive. */
export function BrandLockup({ href = "/", tone = "ink", compact = false }: BrandLockupProps) {
  const className = "flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta";

  const mark = (
    <>
      <Image
        src={appContent.logoSrc}
        alt=""
        width={36}
        height={36}
        priority
        className="h-9 w-9 object-contain"
      />
      <span
        className={cn(
          "text-[1.35rem] leading-none font-bold tracking-tight",
          compact ? "hidden sm:inline" : "",
          tone === "onBrand" ? "text-white" : "text-ink",
        )}
      >
        {appContent.appName}
      </span>
    </>
  );

  if (!href) {
    return <div className={className}>{mark}</div>;
  }

  return (
    <Link href={href} className={cn(className, "cursor-pointer")}>
      {mark}
    </Link>
  );
}
