"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { shellContent } from "@/lib/content/shell";
import { Icon } from "@/components/layout/Icon";
import { RouteIllustration } from "@/components/layout/RouteIllustration";

interface HomeIntroProps {
  greeting: string;
}

const stepIcons = ["flag", "route", "check"] as const;

/** Home: greeting, empty summary and the three first steps. */
export function HomeIntro({ greeting }: HomeIntroProps) {
  const shouldReduceMotion = useReducedMotion();
  const enter = shouldReduceMotion ? false : { opacity: 0, y: 10 };
  const page = shellContent.inicioPage;

  return (
    <div className="flex flex-1 flex-col gap-8 p-4 sm:p-8 lg:p-12">
      <motion.header
        initial={enter}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="text-[11px] font-bold tracking-[0.04em] text-cta uppercase">{page.eyebrow}</p>
        <h1 className="mt-2.5 text-[1.75rem] font-bold tracking-tight text-ink sm:text-[2.125rem]">
          {greeting}
        </h1>
        <p className="mt-2.5 max-w-2xl text-[15px] leading-6 text-muted">{page.lead}</p>
      </motion.header>

      <motion.section
        initial={enter}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: shouldReduceMotion ? 0 : 0.06, ease: [0.22, 1, 0.36, 1] }}
        aria-labelledby="home-empty-title"
        className="flex flex-col items-start gap-8 rounded-2xl border border-border bg-surface p-6 shadow-[0_4px_16px_rgba(21,35,62,0.02)] sm:p-10 lg:flex-row lg:items-center"
      >
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.04em] text-cta uppercase">
            <Icon name="dot" className="h-4 w-4" />
            {page.emptyEyebrow}
          </p>
          <h2
            id="home-empty-title"
            className="mt-4 max-w-sm text-[1.75rem] leading-tight font-semibold text-ink"
          >
            {page.emptyTitle}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-muted">{page.emptyBody}</p>
          <Link
            href="/objetivos/nuevo"
            className="mt-5 inline-flex h-[46px] cursor-pointer items-center gap-2 rounded-lg bg-cta px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2"
          >
            <Icon name="plus" className="h-[18px] w-[18px]" />
            {page.emptyAction}
          </Link>
        </div>
        <div className="flex w-full flex-col items-center justify-center overflow-visible rounded-3xl bg-wash px-5 py-6 lg:h-[266px] lg:w-[440px] lg:shrink-0">
          <RouteIllustration />
          <p className="mt-3 text-center text-xs font-medium text-cta">{page.illustrationCaption}</p>
        </div>
      </motion.section>

      <section aria-labelledby="home-steps-title" className="pt-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="home-steps-title" className="text-xl font-semibold text-ink">
            {page.stepsTitle}
          </h2>
          <p className="text-xs text-muted">{page.stepsAside}</p>
        </div>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {page.steps.map((step, index) => (
            <li key={step.id} className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex items-center justify-between">
                <Icon name={stepIcons[index] ?? "flag"} className="h-[22px] w-[22px] text-cta" />
                <span className="text-xs text-faint">{step.id}</span>
              </div>
              <p className="mt-4 text-base font-semibold text-ink">{step.title}</p>
              <p className="mt-2 text-[13px] leading-6 text-muted">{step.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 flex items-center gap-2 text-xs text-muted">
          <Icon name="sparkles" className="h-4 w-4" />
          {page.encouragement}
        </p>
      </section>
    </div>
  );
}
