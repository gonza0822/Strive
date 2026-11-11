import type { ReactNode } from "react";

interface PageHeadingProps {
  eyebrow: string;
  title: string;
  lead?: string;
  action?: ReactNode;
}

/** Eyebrow, title and lead used across the workspace screens. */
export function PageHeading({ eyebrow, title, lead, action }: PageHeadingProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-[0.04em] text-cta uppercase">{eyebrow}</p>
        <h1 className="mt-2.5 text-[1.75rem] font-bold tracking-tight text-ink sm:text-[2.125rem]">
          {title}
        </h1>
        {lead ? <p className="mt-2.5 max-w-2xl text-[15px] leading-6 text-muted">{lead}</p> : null}
      </div>
      {action ? <div className="w-full shrink-0 sm:w-auto">{action}</div> : null}
    </div>
  );
}
